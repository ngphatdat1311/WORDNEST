import type { TeacherPersonaId, TeacherVoiceId } from '../types/exam.ts';

export interface BilingualSegment {
  lang: 'vi' | 'en';
  text: string;
}

const VIET_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

// Common English exam terms that may appear without explicit <en> tags
const AUTO_ENGLISH_PHRASE_RE =
  /\b(True\/False\/Not Given|Yes\/No\/Not Given|Not Given|Multiple Choice|Word Forms?|Part\s?[1-7]|IELTS|TOEIC|paraphras(?:e|ing)|collocation|distractor|however|although|despite|otherwise|therefore|nevertheless|complimentary|resilience|mitigate|hydroponic|arborists|particulate|reimbursement|troubleshooting|rescheduled?|eligible|embodied carbon|trade-off)\b/gi;

/**
 * Splits a teacher utterance into alternating Vietnamese and English segments so each
 * language is synthesized by its native neural voice without awkward cross-language accents.
 */
export function parseBilingualSegments(rawText: string): BilingualSegment[] {
  const cleaned = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const initial: BilingualSegment[] = [];
  const tagRe = /<en>([\s\S]*?)<\/en>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const before = cleaned.slice(lastIndex, match.index).trim();
      if (before) initial.push({ lang: 'vi', text: before });
    }
    const enInner = match[1].trim();
    if (enInner) initial.push({ lang: 'en', text: enInner });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < cleaned.length) {
    const tail = cleaned.slice(lastIndex).trim();
    if (tail) initial.push({ lang: 'vi', text: tail });
  }

  // Secondary pass: detect untagged English exam terminology inside Vietnamese chunks
  const expanded: BilingualSegment[] = [];
  for (const seg of initial) {
    if (seg.lang === 'en') {
      expanded.push(seg);
      continue;
    }
    if (!VIET_DIACRITIC_RE.test(seg.text) && /[a-zA-Z]{3,}/.test(seg.text)) {
      // Entire chunk has no Vietnamese diacritics and contains Latin words -> treat as English
      expanded.push({ lang: 'en', text: seg.text });
      continue;
    }
    let idx = 0;
    let m: RegExpExecArray | null;
    AUTO_ENGLISH_PHRASE_RE.lastIndex = 0;
    while ((m = AUTO_ENGLISH_PHRASE_RE.exec(seg.text)) !== null) {
      if (m.index > idx) {
        const left = seg.text.slice(idx, m.index).trim();
        if (left) expanded.push({ lang: 'vi', text: left });
      }
      expanded.push({ lang: 'en', text: m[0].trim() });
      idx = m.index + m[0].length;
    }
    if (idx < seg.text.length) {
      const rest = seg.text.slice(idx).trim();
      if (rest) expanded.push({ lang: 'vi', text: rest });
    }
  }

  // Merge adjacent segments of the same language
  const merged: BilingualSegment[] = [];
  for (const seg of expanded) {
    if (!seg.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.lang === seg.lang) {
      prev.text = `${prev.text} ${seg.text}`.replace(/\s+([,.;!?])/g, '$1');
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

export function stripSpeechMarkup(text: string): string {
  return String(text || '').replace(/<\/?en>/gi, '').trim();
}

/**
 * Normalizes teacher prose into clean, breath-friendly spoken text so neural TTS
 * uses natural phrasing, commas, and pauses instead of stumbling on UI symbols.
 */
export function normalizeTextForNaturalSpeech(rawText: string, lang: 'vi' | 'en' = 'vi'): string {
  let text = String(rawText || '').replace(/<\/?en>/gi, '');
  // Remove emoji / decorative pictographs that cause awkward TTS pauses
  text = text.replace(/\p{Extended_Pictographic}/gu, ' ');
  // Replace fill-in-the-blank underscores (e.g. "a ______ breakdown")
  text = text.replace(/_{2,}/g, lang === 'en' ? ' blank ' : ' chỗ trống ');
  // Remove markdown decorators
  text = text.replace(/[*`~#]+/g, '');
  // Expand exam abbreviations that TTS reads awkwardly
  if (lang === 'vi') {
    text = text
      .replace(/\bTFNG\b/gi, 'True, False, Not Given')
      .replace(/\bYNNG\b/gi, 'Yes, No, Not Given')
      .replace(/\bMCQ\b/gi, 'trắc nghiệm')
      .replace(/\bQ(\d+)\b/g, 'Câu $1');
  }
  // Turn parentheticals into gentle comma-paced asides
  text = text.replace(/\(([^()]{1,100})\)/g, ', $1, ');
  // Replace slashes between words (e.g. "TRUE/FALSE/NOT GIVEN" or "Anh/Việt") with natural pauses
  text = text.replace(/([A-Za-zÀ-ỹ])\s*\/\s*([A-Za-zÀ-ỹ])/g, '$1, $2');
  // Turn dashes, bullets, arrows, colons into natural breath commas
  text = text
    .replace(/[—–]+/g, ', ')
    .replace(/\s+-\s+/g, ', ')
    .replace(/\s*[·•→↔|]\s*/g, ', ')
    .replace(/;\s*/g, ', ')
    .replace(/:\s+/g, ', ');
  // Collapse redundant punctuation & whitespace
  text = text
    .replace(/,\s*([.!?])/g, '$1')
    .replace(/([.!?])\s*,+/g, '$1 ')
    .replace(/,\s*,+/g, ', ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/^[,.\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text;
}

function countLatinWords(text: string): number {
  const m = text.match(/[A-Za-z]{2,}/g);
  return m ? m.length : 0;
}

function splitSentencesByBudget(cleanText: string, firstMaxLen: number, restMaxLen: number): string[] {
  const normalized = cleanText.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= firstMaxLen) return [normalized];

  // Protect common abbreviations (Mr., Ms., Dr., e.g., i.e., A.M., P.M.) from false sentence breaks
  const protectedText = normalized.replace(
    /\b(Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e|A\.M|P\.M)\./gi,
    '$1\u0000'
  );
  const sentences = protectedText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\u0000/g, '.').trim())
    .filter(Boolean);

  const chunks: string[] = [];
  const pushOversized = (seg: string) => {
    let rem = seg;
    while (rem.length > (chunks.length === 0 ? firstMaxLen : restMaxLen)) {
      const limit = chunks.length === 0 ? firstMaxLen : restMaxLen;
      let cut = rem.lastIndexOf(', ', limit);
      if (cut < Math.max(28, limit * 0.35)) cut = rem.lastIndexOf(' ', limit);
      if (cut < 18) cut = limit;
      const head = rem.slice(0, cut + 1).trim();
      if (head) chunks.push(head);
      rem = rem.slice(cut + 1).trim();
    }
    if (rem) chunks.push(rem);
  };

  let current = '';
  for (const s of sentences) {
    const budget = chunks.length === 0 ? firstMaxLen : restMaxLen;
    if (!current) {
      if (s.length > budget) {
        pushOversized(s);
      } else {
        current = s;
      }
    } else if (current.length + 1 + s.length <= budget) {
      current += ' ' + s;
    } else {
      chunks.push(current);
      const nextBudget = chunks.length === 0 ? firstMaxLen : restMaxLen;
      if (s.length > nextBudget) {
        pushOversized(s);
        current = '';
      } else {
        current = s;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [normalized.slice(0, firstMaxLen)];
}

// Common unaccented Vietnamese words that must NEVER be misclassified as English when adjacent to English terms
const COMMON_VIET_UNACCENTED = new Set([
  'a', 'ai', 'an', 'anh', 'ao', 'ba', 'bac', 'bai', 'ban', 'bang', 'bao', 'bat', 'bay', 'be', 'ben',
  'bi', 'biet', 'bo', 'boi', 'bon', 'buoc', 'ca', 'cac', 'cach', 'cai', 'cam', 'can', 'cao', 'cau',
  'cha', 'cham', 'chan', 'chao', 'chat', 'chay', 'che', 'chi', 'chia', 'chieu', 'chin', 'chinh',
  'cho', 'choi', 'chon', 'chu', 'chua', 'chuan', 'chung', 'chut', 'chuyen', 'co', 'coi', 'con',
  'cong', 'cu', 'cua', 'cuc', 'cum', 'cung', 'cuoi', 'da', 'dai', 'dan', 'dang', 'danh', 'dao',
  'dap', 'dat', 'dau', 'day', 'de', 'dem', 'den', 'deu', 'di', 'dia', 'diem', 'dieu', 'dinh', 'do',
  'doan', 'doc', 'doi', 'don', 'dong', 'du', 'dua', 'dung', 'duoc', 'duoi', 'em', 'gach', 'gan',
  'gap', 'gia', 'giai', 'giam', 'gian', 'giang', 'giao', 'giay', 'gi', 'giu', 'giua', 'giup', 'go',
  'goi', 'gom', 'ha', 'hai', 'han', 'hang', 'hay', 'he', 'het', 'hieu', 'hinh', 'ho', 'hoa', 'hoac',
  'hoc', 'hoi', 'hom', 'hon', 'hop', 'huong', 'it', 'ke', 'kem', 'ket', 'kha', 'khac', 'khai',
  'kham', 'khan', 'khao', 'khi', 'kho', 'khoa', 'khoang', 'khoanh', 'khong', 'khu', 'kia', 'kiem',
  'kien', 'kieu', 'ky', 'la', 'lai', 'lam', 'lan', 'lap', 'lau', 'lay', 'le', 'len', 'lien', 'lo',
  'loai', 'loi', 'lon', 'lop', 'luat', 'luc', 'luon', 'luot', 'luu', 'ly', 'ma', 'mac', 'mai', 'manh',
  'mat', 'mau', 'may', 'me', 'mem', 'minh', 'mo', 'moi', 'mon', 'mong', 'mot', 'mua', 'muc', 'muon',
  'na', 'nam', 'nang', 'nao', 'nap', 'nay', 'ne', 'nem', 'nen', 'net', 'neu', 'nga', 'ngan', 'ngang',
  'ngay', 'nghe', 'nghi', 'nghia', 'ngoai', 'ngoi', 'ngon', 'ngu', 'nguoc', 'nguoi', 'nguon', 'nha',
  'nhac', 'nham', 'nhan', 'nhanh', 'nhap', 'nhat', 'nhe', 'nhieu', 'nhin', 'nhip', 'nho', 'nhom',
  'nhu', 'nhung', 'no', 'noi', 'non', 'nop', 'nu', 'nua', 'nuoc', 'o', 'ok', 'on', 'ong', 'phai',
  'phan', 'phap', 'phat', 'phep', 'phim', 'phut', 'qua', 'quan', 'quay', 'quen', 'quyet', 'ra',
  'rang', 'rat', 'rieng', 'ro', 'roi', 'rong', 'rut', 'sai', 'san', 'sang', 'sao', 'sat', 'sau',
  'se', 'so', 'song', 'su', 'sua', 'suy', 'ta', 'tac', 'tai', 'tam', 'tan', 'tang', 'tao', 'tap',
  'tat', 'tay', 'te', 'ten', 'tha', 'thach', 'thai', 'tham', 'than', 'thang', 'thanh', 'thao', 'thap',
  'that', 'thay', 'the', 'them', 'theo', 'thi', 'thich', 'thien', 'thieu', 'tho', 'thoai', 'thoi',
  'thong', 'thu', 'thua', 'thuc', 'thue', 'thung', 'thuoc', 'thuong', 'ti', 'tich', 'tien', 'tieng',
  'tiep', 'tiet', 'tieu', 'tim', 'tin', 'tinh', 'to', 'toa', 'toan', 'toc', 'toi', 'tom', 'ton',
  'tong', 'tot', 'tra', 'trai', 'tram', 'tran', 'trang', 'tranh', 'trao', 'tren', 'tri', 'trinh',
  'tro', 'trong', 'tru', 'truc', 'trung', 'truoc', 'tu', 'tuan', 'tui', 'tung', 'tuy', 'ua', 'uoc',
  'va', 'vai', 'van', 'vao', 'vat', 'vay', 've', 'vi', 'viec', 'vien', 'viet', 'vong', 'vo', 'voi',
  'vua', 'vui', 'vung', 'vuot', 'xa', 'xac', 'xai', 'xay', 'xe', 'xem', 'xen', 'xep', 'xin', 'xoa',
  'xong', 'xu', 'xuat', 'xung', 'xuong', 'y', 'yeu', 'nha', 'coi', 'ha', 'nhi', 'a', 'o', 'u',
]);

// High-confidence English exam & everyday words that could otherwise look short/ambiguous
const KNOWN_ENGLISH_WORDS = new Set([
  'ielts', 'toeic', 'true', 'false', 'not', 'given', 'yes', 'no', 'part', 'band', 'gap', 'fill',
  'word', 'form', 'forms', 'noun', 'verb', 'adj', 'adv', 'tip', 'tips', 'note', 'pdf', 'quiz',
  'score', 'test', 'exam', 'mock', 'scan', 'trap', 'heat', 'land', 'cost', 'rate', 'time', 'date',
  'plan', 'data', 'list', 'link', 'text', 'line', 'page', 'item', 'case', 'fact', 'rule', 'idea',
  'main', 'best', 'good', 'high', 'low', 'more', 'most', 'less', 'only', 'just', 'very', 'much',
  'many', 'some', 'each', 'both', 'same', 'next', 'last', 'past', 'full', 'free', 'real', 'true',
  'open', 'make', 'take', 'give', 'find', 'keep', 'turn', 'work', 'need', 'want', 'mean', 'read',
  'play', 'move', 'live', 'help', 'talk', 'tell', 'show', 'hear', 'feel', 'seem', 'look', 'call',
  'come', 'from', 'with', 'that', 'this', 'they', 'them', 'then', 'than', 'when', 'what', 'which',
  'where', 'while', 'about', 'after', 'under', 'above', 'until', 'since', 'never', 'often', 'still',
  'audio', 'video', 'voice', 'email', 'staff', 'price', 'prices', 'urban', 'green', 'solar', 'power',
  'plant', 'plants', 'water', 'noise', 'light', 'space', 'place', 'state', 'point', 'sense', 'focus',
  'check', 'match', 'blank', 'quote', 'draft', 'essay', 'topic', 'skill', 'study', 'learn', 'coach',
  'tutor', 'flashcard', 'shadowing', 'dictation', 'speaking', 'writing', 'reading', 'listening',
]);

// Short English glue words (articles/prepositions/conjunctions) that belong inside an English phrase
// ONLY when immediately adjacent to a strong English word
const ENGLISH_PHRASE_CONNECTORS = new Set([
  'a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'by', 'as', 'or', 'and', 'is', 'are',
  'was', 'were', 'be', 'of', 'up', 'out', 'off', 'per', 'vs', 'no', 'not',
]);

// Strictly non-Vietnamese phonological cues:
// - Letters absent from Vietnamese alphabet (f, j, w, z)
// - Consonant clusters impossible in Vietnamese (br, cr, dr, fr, gr, pr, bl, cl, fl, gl, pl, sl, sk, sm, sn, sp, st, sw, tw, wr, kn, sc, sh, ck, x)
// - Word-final consonants impossible in Vietnamese (Vietnamese only ends in c/ch/m/n/ng/nh/p/t)
// - Distinct English morphological suffixes (-tion, -sion, -ment, -ness, -able, -ible, -ous, -ive, -ing, -ity, -ism, -ist, -ize, -ise)
const STRONG_ENGLISH_PATTERN_RE =
  /[fjwzx]|sh|ck|^(?:br|cr|dr|fr|gr|pr|str|spr|bl|cl|fl|gl|pl|sl|sk|sm|sn|sp|st|sw|tw|wr|kn|sc)|(?:[bdfklrsv])(?=$)|(?:tion|sion|ment|ness|able|ible|less|ful|ous|ive|ing|ity|ism|ist|ize|ise|ate|ify|ed|ly|er|or|ce|se|ge|ve|te|de|ke|pe|le|re)$/i;

function isStrongEnglishWord(rawToken: string): boolean {
  const core = rawToken.replace(/^[^A-Za-zÀ-ỹ]+|[^A-Za-zÀ-ỹ]+$/g, '');
  if (core.length < 2) return false;
  if (VIET_DIACRITIC_RE.test(core)) return false;
  if (!/^[A-Za-z'-]+$/.test(core)) return false;
  const lower = core.toLowerCase();
  if (KNOWN_ENGLISH_WORDS.has(lower)) return true;
  if (COMMON_VIET_UNACCENTED.has(lower)) return false;
  // Never blindly mark unaccented Vietnamese words (like "khoan", "nhanh", "khoang", "trang") as English!
  return STRONG_ENGLISH_PATTERN_RE.test(lower);
}

/**
 * Splits a Vietnamese prose string containing untagged English phrases into alternating
 * Vietnamese and English segments. Only switches to English for multi-word English phrases (>= 2 words)
 * or strong non-Vietnamese terms >= 7 chars so sentences stay smooth and never fragment into 6+ micro-clips.
 */
function splitInlineEnglishFromVietnamese(rawVi: string): BilingualSegment[] {
  const cleaned = normalizeTextForNaturalSpeech(rawVi, 'vi');
  if (!cleaned) return [];

  // Pure English check first
  if (!VIET_DIACRITIC_RE.test(cleaned) && countLatinWords(cleaned) >= 2) {
    return [{ lang: 'en', text: normalizeTextForNaturalSpeech(rawVi, 'en') }];
  }

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const langs: Array<'vi' | 'en'> = tokens.map((tok) =>
    isStrongEnglishWord(tok) ? 'en' : 'vi'
  );

  // Pull English connector words ("a", "the", "of", "in", "not"...) into adjacent English phrases
  for (let i = 0; i < tokens.length; i++) {
    if (langs[i] !== 'vi') continue;
    const core = tokens[i].replace(/^[^A-Za-zÀ-ỹ]+|[^A-Za-zÀ-ỹ]+$/g, '').toLowerCase();
    if (!ENGLISH_PHRASE_CONNECTORS.has(core)) continue;
    const prevIsEn = i > 0 && langs[i - 1] === 'en' && !/[.!?]$/.test(tokens[i - 1]);
    const nextIsEn = i + 1 < tokens.length && langs[i + 1] === 'en' && !/[.!?]$/.test(tokens[i]);
    if ((prevIsEn && nextIsEn) || (nextIsEn && (core === 'a' || core === 'an' || core === 'the' || core === 'not'))) {
      langs[i] = 'en';
    }
  }

  // Group into spans; keep isolated tiny 1-word English tokens (<= 6 chars like "TRUE", "Part", "Tip")
  // inside Vietnamese flow unless explicitly wrapped in <en>...</en> so speech stays cohesive & avoids micro-switching!
  const rawSpans: Array<{ lang: 'vi' | 'en'; tokens: string[] }> = [];
  for (let i = 0; i < tokens.length; i++) {
    const lang = langs[i];
    const prev = rawSpans[rawSpans.length - 1];
    if (prev && prev.lang === lang) {
      prev.tokens.push(tokens[i]);
    } else {
      rawSpans.push({ lang, tokens: [tokens[i]] });
    }
  }

  const segs: BilingualSegment[] = [];
  for (const span of rawSpans) {
    const text = span.tokens.join(' ');
    const coreSingle = span.tokens.length === 1
      ? span.tokens[0].replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '')
      : '';
    const keepAsEn =
      span.lang === 'en' &&
      (span.tokens.length >= 2 || coreSingle.length >= 7);
    const effectiveLang: 'vi' | 'en' = keepAsEn ? 'en' : 'vi';
    const prev = segs[segs.length - 1];
    if (prev && prev.lang === effectiveLang) {
      prev.text = `${prev.text} ${text}`;
    } else {
      segs.push({ lang: effectiveLang, text });
    }
  }
  return segs;
}

export interface PlannedSpeechChunk extends BilingualSegment {
  tightStart?: boolean;
  tightEnd?: boolean;
}

/**
 * Plans speech chunks for fast first-audio playback (~240ms) and authentic bilingual delivery:
 * - Every <en>...</en> span AND inline English vocabulary/phrases inside Vietnamese sentences
 *   are routed to a native US English neural voice (Andrew / Emma) so English always sounds natural.
 * - Mid-sentence VI <-> EN transitions use tight silence trimming (~20-28ms) and 3-way parallel
 *   prefetch so switching languages inside a sentence sounds seamless without awkward pauses.
 * - Chunk #0 is capped tightly (~95 chars) for instant first-audio start.
 */
export function planSpeechChunks(
  rawMarkup: string,
  firstChunkMaxLen = 95,
  restMaxLen = 190
): PlannedSpeechChunk[] {
  const input = String(rawMarkup || '').trim();
  if (!input) return [];

  const blocks: BilingualSegment[] = [];
  const tagRe = /<en>([\s\S]*?)<\/en>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushSeg = (lang: 'vi' | 'en', text: string) => {
    const trimmed = text.replace(/^[,.\s]+/, '').trim();
    if (!trimmed) return;
    const prev = blocks[blocks.length - 1];
    if (prev && prev.lang === lang) {
      prev.text = `${prev.text} ${trimmed}`.replace(/\s+([,.;!?])/g, '$1');
    } else {
      blocks.push({ lang, text: trimmed });
    }
  };

  while ((match = tagRe.exec(input)) !== null) {
    if (match.index > lastIndex) {
      for (const s of splitInlineEnglishFromVietnamese(input.slice(lastIndex, match.index))) {
        pushSeg(s.lang, s.text);
      }
    }
    const enInner = match[1].trim();
    if (enInner) {
      const hasViet = VIET_DIACRITIC_RE.test(enInner);
      const normEn = normalizeTextForNaturalSpeech(enInner, hasViet ? 'vi' : 'en');
      if (normEn) pushSeg(hasViet ? 'vi' : 'en', normEn);
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    for (const s of splitInlineEnglishFromVietnamese(input.slice(lastIndex))) {
      pushSeg(s.lang, s.text);
    }
  }

  const planned: PlannedSpeechChunk[] = [];
  for (const blk of blocks) {
    const isFirst = planned.length === 0;
    const parts = splitSentencesByBudget(
      blk.text,
      isFirst ? firstChunkMaxLen : restMaxLen,
      restMaxLen
    );
    for (const part of parts) {
      if (part) planned.push({ lang: blk.lang, text: part });
    }
  }

  // Mark mid-sentence language switches so audio trimming keeps transitions snappy & natural
  for (let i = 0; i < planned.length - 1; i++) {
    const cur = planned[i];
    const next = planned[i + 1];
    const endsSentence = /[.!?]$/.test(cur.text);
    if (!endsSentence && cur.lang !== next.lang) {
      cur.tightEnd = true;
      next.tightStart = true;
    }
  }

  return planned;
}

let lastWarmupAt = 0;

/**
 * Silently pre-warms the server's Edge Neural WebSocket connection so the teacher's first spoken
 * sentence starts immediately (~240ms) instead of paying a cold TLS/WS handshake penalty (~670ms).
 */
export function warmupTutorVoice(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastWarmupAt < 30_000) return;
  lastWarmupAt = now;
  void fetch('/api/tutor-tts?action=warmup', { method: 'GET' }).catch(() => {});
}

export interface BilingualPlaybackOptions {
  persona: TeacherPersonaId;
  voiceId?: TeacherVoiceId;
  vieneuVoice?: string;
  rate: number;
  onMouthLevel?: (level: number) => void;
  onSpeakingChange?: (speaking: boolean) => void;
}

/**
 * Plays alternating Vietnamese + English teacher speech via /api/tutor-tts (Edge Neural TTS
 * with Google TTS fallback) with lookahead segment preloading and live Web Audio RMS lip-sync.
 */
export class BilingualVoicePlayer {
  private abortController: AbortController | null = null;
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private rafId: number | null = null;
  private fallbackTimer: number | null = null;
  private playToken = 0;
  private activeOnMouthLevel?: (level: number) => void;
  private activeOnSpeakingChange?: (speaking: boolean) => void;
  private streamQueue: Array<{
    text: string;
    lang: 'vi' | 'en';
    tightStart?: boolean;
    tightEnd?: boolean;
    fetchPromise: Promise<{ buf: ArrayBuffer; provider: string } | null> | null;
  }> = [];
  private streamOpts: BilingualPlaybackOptions | null = null;
  private streamToken = 0;
  private streamClosed = true;
  private streamWakeResolver: (() => void) | null = null;

  public stop(): void {
    this.playToken += 1;
    this.streamClosed = true;
    this.streamQueue = [];
    this.streamOpts = null;
    if (this.streamWakeResolver) {
      this.streamWakeResolver();
      this.streamWakeResolver = null;
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.activeSource = null;
    }
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.fallbackTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    // Always reset UI speaking & mouth callbacks synchronously on barge-in / stop
    const mouthCb = this.activeOnMouthLevel;
    const speakingCb = this.activeOnSpeakingChange;
    this.activeOnMouthLevel = undefined;
    this.activeOnSpeakingChange = undefined;
    mouthCb?.(0);
    speakingCb?.(false);
  }

  public dispose(): void {
    this.stop();
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      try {
        if (ctx.state !== 'closed') {
          void ctx.close().catch(() => {});
        }
      } catch {
        // Ignore close error
      }
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      this.audioCtx = new Ctor();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private async fetchUnifiedAudio(
    text: string,
    lang: 'vi' | 'en',
    voiceId: TeacherVoiceId,
    vieneuVoice: string,
    rate: number,
    signal: AbortSignal
  ): Promise<{ buf: ArrayBuffer; provider: string } | null> {
    const qs = new URLSearchParams({
      text,
      lang,
      voiceId,
      vieneuVoice,
      rate: String(rate),
    });
    try {
      const res = await fetch(`/api/tutor-tts?${qs.toString()}`, { signal });
      if (!res.ok) return null;
      const provider = res.headers.get('x-tts-provider') || 'edge-neural';
      const buf = await res.arrayBuffer();
      return buf.byteLength > 256 ? { buf, provider } : null;
    } catch {
      return null;
    }
  }

  private computeTrimWindow(
    audioBuffer: AudioBuffer,
    tightStart = false,
    tightEnd = false
  ): { offset: number; duration: number } {
    const total = audioBuffer.duration;
    if (total < 0.25) return { offset: 0, duration: total };
    const ch = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const threshold = 0.006;
    const startPadSamples = Math.floor(sr * (tightStart ? 0.018 : 0.042));
    const endPadSamples = Math.floor(sr * (tightEnd ? 0.025 : 0.11));

    let startSample = 0;
    for (let i = 0; i < ch.length; i += 8) {
      if (Math.abs(ch[i]) > threshold) {
        startSample = Math.max(0, i - startPadSamples);
        break;
      }
    }
    let endSample = ch.length;
    for (let i = ch.length - 1; i > startSample; i -= 8) {
      if (Math.abs(ch[i]) > threshold) {
        endSample = Math.min(ch.length, i + endPadSamples);
        break;
      }
    }
    const offset = startSample / sr;
    const duration = Math.max(0.08, (endSample - startSample) / sr);
    return { offset, duration };
  }

  private playBufferWithLipSync(
    ctx: AudioContext,
    audioBuffer: AudioBuffer,
    clientRate: number,
    token: number,
    onMouthLevel?: (level: number) => void,
    tightStart = false,
    tightEnd = false
  ): Promise<void> {
    return new Promise((resolve) => {
      if (token !== this.playToken) {
        resolve();
        return;
      }
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = Math.max(0.85, Math.min(1.25, clientRate));

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      source.connect(analyser);
      analyser.connect(ctx.destination);
      this.activeSource = source;

      let lastEmit = 0;
      const sampleLoop = (ts: number) => {
        if (token !== this.playToken || this.activeSource !== source) {
          onMouthLevel?.(0);
          return;
        }
        if (ts - lastEmit >= 38) {
          lastEmit = ts;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          const mouth = Math.min(1, Math.max(0, (rms - 0.012) * 5.2));
          onMouthLevel?.(mouth);
        }
        this.rafId = window.requestAnimationFrame(sampleLoop);
      };

      this.rafId = window.requestAnimationFrame(sampleLoop);

      source.onended = () => {
        if (this.activeSource === source) {
          this.activeSource = null;
        }
        if (this.rafId !== null) {
          window.cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        onMouthLevel?.(0);
        resolve();
      };

      try {
        const { offset, duration } = this.computeTrimWindow(audioBuffer, tightStart, tightEnd);
        source.start(0, offset, duration);
      } catch {
        onMouthLevel?.(0);
        resolve();
      }
    });
  }

  private playWebSpeechFallback(
    seg: BilingualSegment,
    rate: number,
    token: number,
    onMouthLevel?: (level: number) => void
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      if (token !== this.playToken) {
        resolve();
        return;
      }
      const utter = new SpeechSynthesisUtterance(seg.text);
      utter.lang = seg.lang === 'en' ? 'en-US' : 'vi-VN';
      utter.rate = Math.max(0.75, Math.min(1.35, rate));

      let phase = 0;
      this.fallbackTimer = window.setInterval(() => {
        if (token !== this.playToken) {
          if (this.fallbackTimer !== null) {
            window.clearInterval(this.fallbackTimer);
            this.fallbackTimer = null;
          }
          onMouthLevel?.(0);
          return;
        }
        phase += 0.65;
        onMouthLevel?.(0.22 + Math.abs(Math.sin(phase)) * 0.55);
      }, 65);

      const finish = () => {
        if (this.fallbackTimer !== null) {
          window.clearInterval(this.fallbackTimer);
          this.fallbackTimer = null;
        }
        onMouthLevel?.(0);
        resolve();
      };

      utter.onend = finish;
      utter.onerror = finish;
      try {
        window.speechSynthesis.speak(utter);
      } catch {
        finish();
      }
    });
  }

  public async speak(rawText: string, opts: BilingualPlaybackOptions): Promise<void> {
    this.stop();
    const chunks = planSpeechChunks(rawText, 95, 190);
    if (chunks.length === 0) return;

    const voiceId: TeacherVoiceId = opts.voiceId || 'namminh_vi';
    const vieneuVoice = opts.vieneuVoice || 'Adam';
    const token = ++this.playToken;
    const controller = new AbortController();
    this.abortController = controller;
    this.activeOnMouthLevel = opts.onMouthLevel;
    this.activeOnSpeakingChange = opts.onSpeakingChange;
    opts.onSpeakingChange?.(true);

    try {
      const ctx = this.ensureAudioContext();
      // Priority lookahead-1 prefetch over the server's single persistent WebSocket:
      // chunk 0 synthesizes first (~240ms) with zero Edge 429 burst risk, and chunk i+1 prefetches
      // seamlessly while chunk i is playing!
      const fetchPromises: Array<Promise<{ buf: ArrayBuffer; provider: string } | null> | null> =
        new Array(chunks.length).fill(null);

      fetchPromises[0] = this.fetchUnifiedAudio(
        chunks[0].text,
        chunks[0].lang,
        voiceId,
        vieneuVoice,
        opts.rate,
        controller.signal
      );

      for (let i = 0; i < chunks.length; i++) {
        if (token !== this.playToken || controller.signal.aborted) break;
        const fetched = fetchPromises[i] ? await fetchPromises[i] : null;
        if (token !== this.playToken || controller.signal.aborted) break;

        // Immediately start prefetching chunk i+1 while chunk i plays
        const ahead = i + 1;
        if (ahead < chunks.length && !fetchPromises[ahead]) {
          fetchPromises[ahead] = this.fetchUnifiedAudio(
            chunks[ahead].text,
            chunks[ahead].lang,
            voiceId,
            vieneuVoice,
            opts.rate,
            controller.signal
          );
        }

        if (fetched && ctx) {
          try {
            const decoded = await ctx.decodeAudioData(fetched.buf.slice(0));
            if (token !== this.playToken || controller.signal.aborted) break;
            // Both Edge Neural and VieNeu-TTS handle speed server-side cleanly; keep WebAudio
            // playbackRate=1.0 to avoid pitch-shifting (chipmunk distortion)
            const clientRate =
              fetched.provider.includes('edge-neural') || fetched.provider.includes('vieneu')
                ? 1.0
                : opts.rate;
            await this.playBufferWithLipSync(
              ctx,
              decoded,
              clientRate,
              token,
              opts.onMouthLevel,
              chunks[i].tightStart,
              chunks[i].tightEnd
            );
            continue;
          } catch {
            // Fall through to Web Speech if decoding fails
          }
        }
        // Use bilingual segment splitter for Web Speech fallback so English terms use en-US!
        const fallbackSegs = parseBilingualSegments(chunks[i].text);
        for (const seg of fallbackSegs) {
          if (token !== this.playToken || controller.signal.aborted) break;
          await this.playWebSpeechFallback(seg, opts.rate, token, opts.onMouthLevel);
        }
      }
    } finally {
      if (token === this.playToken) {
        this.activeOnMouthLevel = undefined;
        this.activeOnSpeakingChange = undefined;
        opts.onMouthLevel?.(0);
        opts.onSpeakingChange?.(false);
      }
    }
  }

  /**
   * Starts an incremental real-time TTS session fed clause-by-clause while the LLM is still
   * streaming text. Clause #1 begins audio synthesis & playback immediately without waiting
   * for the full response to complete.
   */
  public beginStream(opts: BilingualPlaybackOptions): number {
    this.stop();
    const token = ++this.playToken;
    const controller = new AbortController();
    this.abortController = controller;
    this.streamToken = token;
    this.streamOpts = opts;
    this.streamClosed = false;
    this.streamQueue = [];
    this.activeOnMouthLevel = opts.onMouthLevel;
    this.activeOnSpeakingChange = opts.onSpeakingChange;
    opts.onSpeakingChange?.(true);

    const voiceId: TeacherVoiceId = opts.voiceId || 'namminh_vi';
    const vieneuVoice = opts.vieneuVoice || 'Adam';
    const ctx = this.ensureAudioContext();

    void (async () => {
      try {
        while (token === this.playToken && !controller.signal.aborted) {
          if (this.streamQueue.length === 0) {
            if (this.streamClosed) break;
            await new Promise<void>((resolve) => {
              this.streamWakeResolver = resolve;
            });
            continue;
          }

          const item = this.streamQueue.shift()!;
          if (!item.fetchPromise) {
            item.fetchPromise = this.fetchUnifiedAudio(
              item.text,
              item.lang,
              voiceId,
              vieneuVoice,
              opts.rate,
              controller.signal
            );
          }

          const fetched = await item.fetchPromise;
          if (token !== this.playToken || controller.signal.aborted) break;

          // Lookahead-1 prefetch for the next queued clause while playing current clause
          const peekNext = this.streamQueue[0];
          if (peekNext && !peekNext.fetchPromise) {
            peekNext.fetchPromise = this.fetchUnifiedAudio(
              peekNext.text,
              peekNext.lang,
              voiceId,
              vieneuVoice,
              opts.rate,
              controller.signal
            );
          }

          if (fetched && ctx) {
            try {
              const decoded = await ctx.decodeAudioData(fetched.buf.slice(0));
              if (token !== this.playToken || controller.signal.aborted) break;
              const clientRate =
                fetched.provider.includes('edge-neural') || fetched.provider.includes('vieneu')
                  ? 1.0
                  : opts.rate;
              await this.playBufferWithLipSync(
                ctx,
                decoded,
                clientRate,
                token,
                opts.onMouthLevel,
                item.tightStart,
                item.tightEnd
              );
              continue;
            } catch {
              // Fall through to Web Speech
            }
          }

          const fallbackSegs = parseBilingualSegments(item.text);
          for (const seg of fallbackSegs) {
            if (token !== this.playToken || controller.signal.aborted) break;
            await this.playWebSpeechFallback(seg, opts.rate, token, opts.onMouthLevel);
          }
        }
      } finally {
        if (token === this.playToken) {
          this.streamClosed = true;
          this.streamOpts = null;
          this.activeOnMouthLevel = undefined;
          this.activeOnSpeakingChange = undefined;
          opts.onMouthLevel?.(0);
          opts.onSpeakingChange?.(false);
        }
      }
    })();

    return token;
  }

  public enqueueClause(rawClause: string, sessionToken?: number): void {
    if (this.streamClosed || !this.streamOpts || !this.abortController) return;
    if (sessionToken !== undefined && sessionToken !== this.streamToken) return;
    if (this.streamToken !== this.playToken) return;

    const parts = planSpeechChunks(rawClause, 110, 190);
    if (parts.length === 0) return;

    const voiceId: TeacherVoiceId = this.streamOpts.voiceId || 'namminh_vi';
    const vieneuVoice = this.streamOpts.vieneuVoice || 'Adam';
    const signal = this.abortController.signal;

    for (const part of parts) {
      // Eagerly start fetching ONLY when queue is idle so we never burst Edge Neural with concurrent turns
      const startImmediately = this.streamQueue.length === 0 && !this.activeSource;
      this.streamQueue.push({
        text: part.text,
        lang: part.lang,
        tightStart: part.tightStart,
        tightEnd: part.tightEnd,
        fetchPromise: startImmediately
          ? this.fetchUnifiedAudio(part.text, part.lang, voiceId, vieneuVoice, this.streamOpts.rate, signal)
          : null,
      });
    }

    if (this.streamWakeResolver) {
      const wake = this.streamWakeResolver;
      this.streamWakeResolver = null;
      wake();
    }
  }

  public endStream(sessionToken?: number): void {
    if (sessionToken !== undefined && sessionToken !== this.streamToken) return;
    this.streamClosed = true;
    if (this.streamWakeResolver) {
      const wake = this.streamWakeResolver;
      this.streamWakeResolver = null;
      wake();
    }
  }
}
