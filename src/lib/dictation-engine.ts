import type { TranscriptSegment, WordType } from '../types/wordnest';

/**
 * Extract 11-char YouTube Video ID from watch URL, youtu.be, shorts, embed, live, or raw ID.
 */
export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  const patterns = [
    /(?:youtube\.com\/watch\?(?:[^#]*&)?v=)([a-zA-Z0-9_-]{11})(?=$|[?&#/])/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})(?=$|[?&#/])/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})(?=$|[?&#/])/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})(?=$|[?&#/])/,
    /(?:youtube\.com\/live\/)([a-zA-Z0-9_-]{11})(?=$|[?&#/])/,
  ];

  for (const regex of patterns) {
    const m = trimmed.match(regex);
    if (m?.[1]) return m[1];
  }
  return null;
}

/**
 * Forgiving token normalizer for mobile-friendly English dictation:
 * - Case-insensitive
 * - Forgives missing apostrophes in contractions (dont == don't, werent == weren't, ive == I've)
 * - Forgives missing hyphens (wellknown == well-known)
 * - Strips all surrounding punctuation
 */
export function normalizeToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’‘`'"]/g, '')
    .replace(/[-–—]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export interface WordToken {
  raw: string; // original word with punctuation for clean display
  clean: string; // stripped outer punctuation (keeps inner apostrophes & hyphens)
  leadingPunct: string;
  trailingPunct: string;
  normalized: string;
}

/**
 * Tokenizes an English sentence into speakable/typeable words.
 * Automatically filters out standalone punctuation/dash artifacts (e.g. "--", "—", "...")
 * that frequently appear in YouTube captions so users NEVER get stuck on ghost tokens.
 */
export function tokenizeSentence(text: string): WordToken[] {
  // Strip zero-width spaces/BOM, musical notes, and split dashes/ellipses cleanly
  const preprocessed = text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[♪♫]/g, ' ')
    .replace(/\s*(--+|—|–|\.{3,})\s*/g, ' ')
    .replace(/\u2026/g, ' ')
    .trim();

  if (!preprocessed) return [];

  const tokens: WordToken[] = [];
  for (const raw of preprocessed.split(/\s+/)) {
    if (!raw) continue;
    const normalized = normalizeToken(raw);
    // Skip pure-punctuation ghost tokens that contain zero letters or digits
    if (!normalized) continue;

    // Match leading punctuation, core word (Unicode-aware so accented loanwords like "café"/"résumé" stay intact), trailing punctuation
    const m = raw.match(
      /^([^\p{L}\p{N}]*)([\p{L}\p{N}](?:[\p{L}\p{N}'’`,.-]*[\p{L}\p{N}])?)([^\p{L}\p{N}]*)$/u
    );
    if (!m) {
      tokens.push({
        raw,
        clean: raw,
        leadingPunct: '',
        trailingPunct: '',
        normalized,
      });
    } else {
      tokens.push({
        raw,
        leadingPunct: m[1] || '',
        clean: m[2] || raw,
        trailingPunct: m[3] || '',
        normalized,
      });
    }
  }
  return tokens;
}

export interface DiffWordResult {
  target: WordToken;
  typed: string;
  status: 'correct' | 'wrong' | 'partial' | 'pending';
  charStates: Array<{ char: string; state: 'correct' | 'wrong' | 'missing' }>;
}

/**
 * DOL-style realtime sentence diffing (word + character level).
 * Forgives mobile typing shortcuts:
 * - Missing apostrophes (werent == weren't)
 * - Space-separated hyphenated words ("well known" == "well-known")
 */
export function diffDictation(
  targetText: string,
  typedText: string
): {
  words: DiffWordResult[];
  isComplete: boolean;
  accuracy: number;
  correctCount: number;
  totalCount: number;
} {
  const targetTokens = tokenizeSentence(targetText);
  const hasTrailingSpace = /\s$/.test(typedText);
  const rawTypedParts = typedText.trim()
    ? typedText
        .trim()
        .replace(/\s*(--+|—|–)\s*/g, ' ')
        .split(/\s+/)
        .filter((p) => normalizeToken(p).length > 0)
    : [];

  let correctCount = 0;
  let typedCursor = 0;

  const words: DiffWordResult[] = targetTokens.map((target) => {
    const typedRaw = rawTypedParts[typedCursor] ?? '';
    const targetNorm = target.normalized;

    if (!typedRaw) {
      return {
        target,
        typed: '',
        status: 'pending',
        charStates: [],
      };
    }

    // Handle hyphenated target typed as multiple separate words (e.g. "well known", "up to date")
    let consumed = 1;
    let combinedTyped = typedRaw;
    if (
      target.clean.includes('-') &&
      !isDictationWordMatch(typedRaw, targetNorm)
    ) {
      const hyphenParts = target.clean.split('-').length;
      const maxCombine = Math.min(hyphenParts, rawTypedParts.length - typedCursor);
      for (let k = 2; k <= maxCombine; k++) {
        const joined = rawTypedParts.slice(typedCursor, typedCursor + k).join('');
        if (isDictationWordMatch(joined, targetNorm)) {
          consumed = k;
          combinedTyped = rawTypedParts.slice(typedCursor, typedCursor + k).join(' ');
          break;
        }
      }
    }

    const isLastActive = typedCursor + consumed === rawTypedParts.length && !hasTrailingSpace;
    typedCursor += consumed;

    const typedNorm = normalizeToken(combinedTyped);
    const isExact = isDictationWordMatch(combinedTyped, targetNorm);

    if (isExact) {
      correctCount++;
      return {
        target,
        typed: combinedTyped,
        status: 'correct',
        charStates: target.clean.split('').map((c) => ({ char: c, state: 'correct' })),
      };
    }

    const isPrefix = isDictationWordPrefix(combinedTyped, targetNorm);
    const status: DiffWordResult['status'] = isLastActive && isPrefix ? 'partial' : 'wrong';

    const charStates: DiffWordResult['charStates'] = [];
    const maxLen = Math.max(targetNorm.length, typedNorm.length);
    for (let i = 0; i < maxLen; i++) {
      const tc = targetNorm[i];
      const uc = typedNorm[i];
      if (uc && tc && uc === tc) {
        charStates.push({ char: uc, state: 'correct' });
      } else if (uc) {
        charStates.push({ char: uc, state: 'wrong' });
      } else if (tc) {
        charStates.push({ char: tc, state: 'missing' });
      }
    }

    return {
      target,
      typed: combinedTyped,
      status,
      charStates,
    };
  });

  const extraCount = Math.max(0, rawTypedParts.length - typedCursor);
  const hasExtraTypedWords = extraCount > 0;
  const totalCount = targetTokens.length;
  const isComplete = totalCount > 0 && correctCount === totalCount && !hasExtraTypedWords;
  const denom = totalCount + extraCount;
  const accuracy = denom > 0 ? Math.round((correctCount / denom) * 100) : 0;

  return { words, isComplete, accuracy, correctCount, totalCount };
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'am', 'are', 'was', 'were', 'be', 'to', 'of',
  'in', 'on', 'at', 'for', 'and', 'or', 'but', 'it', 'i', 'you', 'he',
  'she', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'that',
  'this', 'as', 'by', 'so', 'if', 'do', 'no', 'not',
]);

/**
 * Deterministically picks ~35% meaningful keywords to blank out for Fill-in-the-Blanks mode.
 */
export function selectBlankIndices(text: string): number[] {
  const tokens = tokenizeSentence(text);
  if (tokens.length <= 2) return tokens.map((_, i) => i);

  const candidates: number[] = [];
  const fallbacks: number[] = [];

  tokens.forEach((t, i) => {
    if (t.normalized.length >= 4 && !STOP_WORDS.has(t.normalized)) {
      candidates.push(i);
    } else if (t.normalized.length >= 2) {
      fallbacks.push(i);
    }
  });

  const targetCount = Math.max(1, Math.min(4, Math.round(tokens.length * 0.35)));
  const pool =
    candidates.length >= targetCount
      ? candidates
      : [...candidates, ...fallbacks].length > 0
        ? [...candidates, ...fallbacks]
        : tokens.map((_, i) => i);

  const step = Math.max(1, Math.floor(pool.length / targetCount));
  const picked: number[] = [];
  for (let i = 0; i < pool.length && picked.length < targetCount; i += step) {
    picked.push(pool[i]);
  }
  return picked.sort((a, b) => a - b);
}

/**
 * Deterministic shuffle for Tap-to-Order word bank chips.
 */
export function createScrambledChips(
  text: string,
  seed = 7
): Array<{ id: string; token: WordToken; originalIndex: number }> {
  const tokens = tokenizeSentence(text);
  const items = tokens.map((token, idx) => ({
    id: `chip-${idx}-${token.normalized}`,
    token,
    originalIndex: idx,
  }));

  let s = (Math.abs(Math.floor(seed)) + text.length * 31) >>> 0;
  const nextRand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  if (items.length > 1 && items.every((it, i) => it.originalIndex === i)) {
    [items[0], items[1]] = [items[1], items[0]];
  }

  return items;
}

const IRREGULAR_VERBS: Record<string, string[]> = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  become: ['became', 'becoming'],
  begin: ['began', 'begun', 'beginning'],
  bite: ['bit', 'bitten', 'biting'],
  blow: ['blew', 'blown'],
  break: ['broke', 'broken', 'breaking'],
  bring: ['brought'],
  build: ['built'],
  buy: ['bought'],
  catch: ['caught'],
  choose: ['chose', 'chosen', 'choosing'],
  come: ['came', 'coming'],
  cut: ['cutting'],
  do: ['did', 'done', 'does', 'doing'],
  draw: ['drew', 'drawn'],
  drink: ['drank', 'drunk'],
  drive: ['drove', 'driven', 'driving'],
  eat: ['ate', 'eaten'],
  fall: ['fell', 'fallen'],
  feel: ['felt'],
  fight: ['fought'],
  find: ['found'],
  fly: ['flew', 'flown'],
  forget: ['forgot', 'forgotten', 'forgetting'],
  forgive: ['forgave', 'forgiven', 'forgiving'],
  freeze: ['froze', 'frozen', 'freezing'],
  get: ['got', 'gotten', 'getting'],
  give: ['gave', 'given', 'giving'],
  go: ['went', 'gone', 'goes', 'going'],
  grow: ['grew', 'grown'],
  hang: ['hung'],
  have: ['had', 'has', 'having'],
  hear: ['heard'],
  hide: ['hid', 'hidden', 'hiding'],
  hold: ['held'],
  keep: ['kept'],
  know: ['knew', 'known'],
  lead: ['led'],
  leave: ['left', 'leaving'],
  lie: ['lay', 'lain', 'lying'],
  lose: ['lost', 'losing'],
  make: ['made', 'making'],
  mean: ['meant'],
  meet: ['met'],
  pay: ['paid'],
  put: ['putting'],
  read: ['reading'],
  ride: ['rode', 'ridden', 'riding'],
  rise: ['rose', 'risen', 'rising'],
  run: ['ran', 'running'],
  say: ['said'],
  see: ['saw', 'seen'],
  sell: ['sold'],
  send: ['sent'],
  set: ['setting'],
  shake: ['shook', 'shaken', 'shaking'],
  shoot: ['shot'],
  show: ['showed', 'shown'],
  sing: ['sang', 'sung'],
  sit: ['sat', 'sitting'],
  sleep: ['slept'],
  slide: ['slid', 'sliding'],
  speak: ['spoke', 'spoken', 'speaking'],
  spend: ['spent'],
  stand: ['stood'],
  steal: ['stole', 'stolen', 'stealing'],
  stick: ['stuck'],
  strike: ['struck', 'stricken', 'striking'],
  swear: ['swore', 'sworn'],
  swim: ['swam', 'swum', 'swimming'],
  take: ['took', 'taken', 'taking'],
  teach: ['taught'],
  tear: ['tore', 'torn'],
  tell: ['told'],
  think: ['thought'],
  throw: ['threw', 'thrown'],
  understand: ['understood'],
  wake: ['woke', 'woken', 'waking'],
  wear: ['wore', 'worn'],
  win: ['won', 'winning'],
  write: ['wrote', 'written', 'writing'],
};

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildWordVariantsPattern(word: string): string {
  const lower = word.toLowerCase();
  const forms = new Set<string>([lower]);
  if (Object.hasOwn(IRREGULAR_VERBS, lower)) {
    for (const f of IRREGULAR_VERBS[lower]) forms.add(f);
  }
  // Regular inflections (including silent-e drop, y->ies/ied, and CVC consonant doubling e.g. stop->stopped)
  const regularPatterns = [
    `${escapeRegex(lower)}(?:s|es|ed|ing|d)?`,
  ];
  if (lower.endsWith('e') && lower.length >= 3) {
    regularPatterns.push(`${escapeRegex(lower.slice(0, -1))}(?:ing|ed|es)`);
  }
  if (lower.endsWith('y') && lower.length >= 3) {
    regularPatterns.push(`${escapeRegex(lower.slice(0, -1))}(?:ies|ied)`);
  }
  if (lower.length >= 3 && /[aeiou][bcdfghjklmnpqrstvz]$/.test(lower)) {
    const doubled = `${lower}${lower[lower.length - 1]}`;
    regularPatterns.push(`${escapeRegex(doubled)}(?:ed|ing)`);
  }

  const allPatterns = [
    ...Array.from(forms).map(escapeRegex),
    ...regularPatterns,
  ];
  return `(?:${allPatterns.join('|')})`;
}

/**
 * Masks target word or phrasal verb (including regular & irregular inflections)
 * inside the example sentence so Spelling mode NEVER leaks the answer!
 */
export function maskWordInExample(example: string, targetWord: string): string {
  if (!example || !targetWord) return example;
  const cleanTarget = targetWord.trim();
  if (!cleanTarget) return example;

  const words = cleanTarget.split(/\s+/).filter(Boolean);

  // Single word (Unicode-aware boundaries so loanwords like "café" / "naïve" mask properly!)
  if (words.length === 1) {
    const pattern = `(?<![\\p{L}\\p{N}])${buildWordVariantsPattern(words[0])}(?![\\p{L}\\p{N}])`;
    const regex = new RegExp(pattern, 'giu');
    const masked = example.replace(regex, (m) => '_'.repeat(Math.max(5, Math.min(12, m.length))));
    if (masked !== example) return masked;

    // Fallback prefix stem for long words (e.g. collaborate -> collaboration)
    if (words[0].length >= 5) {
      const stem = escapeRegex(words[0].slice(0, -1));
      const stemRegex = new RegExp(`(?<![\\p{L}\\p{N}])${stem}[\\p{L}]*(?![\\p{L}\\p{N}])`, 'giu');
      return example.replace(stemRegex, '_______');
    }
    return example;
  }

  // Multi-word phrase / phrasal verb (e.g. "give up" -> masks "gave up", "giving up", "gave himself up")
  const firstPat = buildWordVariantsPattern(words[0]);
  const restPats = words.slice(1).map((w) => escapeRegex(w.toLowerCase()));
  // Exact consecutive or with 1 optional pronoun/object word between verb & particle
  const consecutiveRegex = new RegExp(`\\b${firstPat}\\s+${restPats.join('\\s+')}\\b`, 'gi');
  let masked = example.replace(consecutiveRegex, (m) =>
    '_'.repeat(Math.max(7, Math.min(14, m.length)))
  );
  if (masked !== example) return masked;

  if (words.length === 2) {
    // Support separable phrasal verbs with 1..4 object words in between (e.g. "turned the job offer down")
    const splitRegex = new RegExp(`\\b${firstPat}\\s+((?:[a-zA-Z'’-]+\\s+){1,4})${restPats[0]}\\b`, 'gi');
    masked = example.replace(splitRegex, (_, middle: string) => `_____ ${middle}___`);
    return masked;
  }

  return example;
}

/**
 * Parse WordNest v1 pipe-separated bulk lines:
 * "word | phonetic | meaning | example | type" OR legacy "word | meaning | example"
 */
function splitCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseBulkLine(line: string): {
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  type: WordType;
} | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;

  // Auto-detect delimiter: WordNest pipe `|` -> Anki/Quizlet Tab `\t` -> CSV `,` (UX-403)
  let parts: string[];
  if (trimmed.includes('|')) {
    parts = trimmed.split('|').map((s) => s.trim());
  } else if (trimmed.includes('\t')) {
    parts = trimmed.split('\t').map((s) => s.trim());
  } else if (trimmed.includes(',')) {
    parts = splitCsvRow(trimmed);
  } else {
    return null;
  }

  if (parts.length < 2 || !parts[0]) return null;
  // Skip common CSV/TSV header rows (e.g. "word,meaning" or "Term\tDefinition")
  if (
    /^(word|term|front|từ|tu vung)$/i.test(parts[0]) &&
    /^(meaning|definition|back|nghĩa|nghia|phonetic|ipa)$/i.test(parts[1] || '')
  ) {
    return null;
  }

  const word = parts[0];
  let phonetic = '';
  let meaning = '';
  let example = '';
  let rawType = '';

  const looksLikePhonetic = (s: string) => /^\/.*\/$/.test(s) || /^\[.*\]$/.test(s);

  if (
    parts.length >= 5 ||
    (parts.length >= 3 && (looksLikePhonetic(parts[1]) || parts[1] === ''))
  ) {
    phonetic = parts[1] || '';
    meaning = parts[2] || '';
    example = parts[3] || '';
    rawType = parts[4] || '';
  } else if (parts.length === 4) {
    // 4-column legacy without phonetic: "word | meaning | example | type"
    meaning = parts[1] || '';
    example = parts[2] || '';
    rawType = parts[3] || '';
  } else {
    meaning = parts[1] || '';
    example = parts[2] || '';
  }

  if (!meaning) return null;

  const type = normalizeWordType(rawType, word);
  return { word, phonetic, meaning, example, type };
}

export function normalizeWordType(raw: string, word = ''): WordType {
  const s = raw.toLowerCase().replace(/[()[\].]/g, '').trim();
  if (['n', 'noun', 'danh từ', 'dt'].includes(s)) return 'noun';
  if (['v', 'verb', 'động từ', 'đt'].includes(s)) return 'verb';
  if (['adj', 'adjective', 'tính từ', 'tt'].includes(s)) return 'adj';
  if (['adv', 'adverb', 'trạng từ'].includes(s)) return 'adv';
  if (['phrase', 'idiom', 'cụm từ', 'phrasal verb'].includes(s)) return 'phrase';
  if (word.trim().includes(' ')) return 'phrase';
  return 'other';
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '0:00';
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function parseSrtTimestamp(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number.isFinite(parts[0]) ? parts[0] : 0;
}

/**
 * Parses SRT, VTT, LRC, or plain line-by-line transcripts into synced TranscriptSegment[].
 */
export function parseSrtOrLrc(
  rawContent: string,
  fallbackDurationSec = 120
): TranscriptSegment[] {
  const safeFallbackDur =
    Number.isFinite(fallbackDurationSec) && fallbackDurationSec > 0 ? fallbackDurationSec : 120;
  const content = rawContent.replace(/\r\n/g, '\n').trim();
  if (!content) return [];

  // 1. Try SRT / WebVTT blocks (optional fractional ms, handles missing blank lines between cues)
  const srtRegex =
    /(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)[^\n]*\n([\s\S]*?)(?=\n\s*\n|\n(?:\d+\s*\n)?\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\s*-->|$)/g;
  const srtSegments: TranscriptSegment[] = [];
  let m: RegExpExecArray | null;
  while ((m = srtRegex.exec(content)) !== null) {
    const start = parseSrtTimestamp(m[1]);
    const end = parseSrtTimestamp(m[2]);
    const text = m[3]
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&#x27;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/\n+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) {
      srtSegments.push({
        id: `srt-${srtSegments.length + 1}`,
        start: Number(start.toFixed(2)),
        end: Number(Math.max(start + 1, end).toFixed(2)),
        text,
      });
    }
  }
  if (srtSegments.length > 0) return srtSegments;

  // 2. Try LRC timestamps (supports multi-timestamp chorus lines like "[00:12.50][01:24.00] Hello")
  const lrcLines = content.split('\n');
  const lrcEntries: Array<{ start: number; text: string }> = [];
  for (const line of lrcLines) {
    const tagRe = /\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]/g;
    const starts: number[] = [];
    let tm: RegExpExecArray | null;
    while ((tm = tagRe.exec(line)) !== null) {
      starts.push(parseInt(tm[1], 10) * 60 + parseFloat(tm[2]));
    }
    if (starts.length > 0) {
      const text = line.replace(tagRe, '').trim();
      if (text) {
        for (const start of starts) {
          lrcEntries.push({ start, text });
        }
      }
    }
  }
  if (lrcEntries.length > 0) {
    lrcEntries.sort((a, b) => a.start - b.start);
    return lrcEntries.map((item, idx) => {
      const nextStart =
        idx + 1 < lrcEntries.length
          ? lrcEntries[idx + 1].start
          : Math.max(item.start + 4, safeFallbackDur);
      return {
        id: `lrc-${idx + 1}`,
        start: Number(item.start.toFixed(2)),
        end: Number(Math.max(item.start + 1.2, nextStart).toFixed(2)),
        text: item.text,
      };
    });
  }

  // 3. Fallback: plain text split by lines, evenly distributed across duration
  const plainLines = content
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^\d+$/.test(l) && l.toUpperCase() !== 'WEBVTT');
  if (!plainLines.length) return [];

  const totalSec = Math.max(plainLines.length * 3, safeFallbackDur);
  const perLine = totalSec / plainLines.length;
  return plainLines.map((text, idx) => ({
    id: `txt-${idx + 1}`,
    start: Number((idx * perLine).toFixed(2)),
    end: Number(((idx + 1) * perLine).toFixed(2)),
    text,
  }));
}

const SPELLING_EQUIVALENTS: Record<string, string> = {
  // US <-> UK common spelling equivalents (Applied Linguistics tolerance)
  colour: 'color',
  colours: 'colors',
  coloured: 'colored',
  colourful: 'colorful',
  favourite: 'favorite',
  favourites: 'favorites',
  behaviour: 'behavior',
  behaviours: 'behaviors',
  honour: 'honor',
  humour: 'humor',
  labour: 'labor',
  neighbour: 'neighbor',
  neighbours: 'neighbors',
  flavour: 'flavor',
  realise: 'realize',
  realised: 'realized',
  realising: 'realizing',
  organise: 'organize',
  organised: 'organized',
  organising: 'organizing',
  recognise: 'recognize',
  recognised: 'recognized',
  analyse: 'analyze',
  analysed: 'analyzed',
  apologise: 'apologize',
  summarise: 'summarize',
  centre: 'center',
  centres: 'centers',
  theatre: 'theater',
  metre: 'meter',
  defence: 'defense',
  licence: 'license',
  practise: 'practice',
  programme: 'program',
  programmes: 'programs',
  travelling: 'traveling',
  travelled: 'traveled',
  cancelled: 'canceled',
  grey: 'gray',
  okay: 'ok',
  // Spoken number equivalents
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven',
  '8': 'eight',
  '9': 'nine',
  '10': 'ten',
  '11': 'eleven',
  '12': 'twelve',
  '13': 'thirteen',
  '14': 'fourteen',
  '15': 'fifteen',
  '16': 'sixteen',
  '17': 'seventeen',
  '18': 'eighteen',
  '19': 'nineteen',
  '20': 'twenty',
  '30': 'thirty',
  '40': 'forty',
  '50': 'fifty',
  '60': 'sixty',
  '70': 'seventy',
  '80': 'eighty',
  '90': 'ninety',
  '100': 'hundred',
  '1000': 'thousand',
  '1st': 'first',
  '2nd': 'second',
  '3rd': 'third',
};

export function canonicalizeDictationToken(normalized: string): string {
  return Object.hasOwn(SPELLING_EQUIVALENTS, normalized)
    ? SPELLING_EQUIVALENTS[normalized]
    : normalized;
}

/**
 * Checks whether a user-typed word matches a target token, forgiving case,
 * punctuation, missing apostrophes/hyphens, US/UK spelling variants, and spoken numbers.
 */
export function isDictationWordMatch(typedRaw: string, targetNormalized: string): boolean {
  const typedNorm = normalizeToken(typedRaw);
  if (!typedNorm || !targetNormalized) return false;
  if (typedNorm === targetNormalized) return true;
  return canonicalizeDictationToken(typedNorm) === canonicalizeDictationToken(targetNormalized);
}

/**
 * Checks whether `typedRaw` is a valid non-empty prefix of the target token (including US/UK canonical form).
 */
const REVERSE_SPELLING_EQUIVALENTS: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = Object.create(null);
  for (const [uk, us] of Object.entries(SPELLING_EQUIVALENTS)) {
    if (!map[us]) map[us] = [];
    map[us].push(uk);
  }
  return map;
})();

export function isDictationWordPrefix(typedRaw: string, targetNormalized: string): boolean {
  const typedNorm = normalizeToken(typedRaw);
  if (!typedNorm || !targetNormalized) return false;
  if (targetNormalized.startsWith(typedNorm)) return true;
  const canonTarget = canonicalizeDictationToken(targetNormalized);
  if (canonTarget.startsWith(typedNorm)) return true;
  const variants = Object.hasOwn(REVERSE_SPELLING_EQUIVALENTS, canonTarget)
    ? REVERSE_SPELLING_EQUIVALENTS[canonTarget]
    : undefined;
  if (variants?.some((v) => v.startsWith(typedNorm))) return true;
  return false;
}

/**
 * Progressive scaffolding hint (Vygotsky ZPD / Bjork Desirable Difficulty):
 * Reveals a word in 3 graduated steps (prefix -> half -> full) instead of giving away
 * the whole answer immediately, maximizing active retrieval & memory retention.
 */
export function getProgressiveWordHint(targetClean: string, currentTyped: string): string {
  const cleanTarget = targetClean.trim();
  if (!cleanTarget) return '';
  const targetNorm = normalizeToken(cleanTarget);
  const typedNorm = normalizeToken(currentTyped);

  // If user already has the full word right, keep it
  if (isDictationWordMatch(currentTyped, targetNorm)) {
    return cleanTarget;
  }

  // Find longest matching prefix length in cleanTarget, advancing past trailing punctuation
  // (e.g. apostrophes/hyphens in "I'm", "it's", "co-op") so hints NEVER get stuck in a loop!
  let matchedChars = 0;
  if (typedNorm && targetNorm.startsWith(typedNorm)) {
    let normSeen = 0;
    for (let i = 0; i < cleanTarget.length && normSeen < typedNorm.length; i++) {
      if (/[a-zA-Z0-9]/.test(cleanTarget[i])) normSeen++;
      matchedChars = i + 1;
    }
    while (matchedChars < cleanTarget.length && !/[a-zA-Z0-9]/.test(cleanTarget[matchedChars])) {
      matchedChars++;
    }
  }

  const len = cleanTarget.length;
  if (len <= 2) return cleanTarget;

  const advancePastPunct = (pos: number) => {
    let p = Math.min(len, pos);
    while (p < len && !/[a-zA-Z0-9]/.test(cleanTarget[p])) p++;
    return p;
  };

  const step1 = advancePastPunct(Math.max(1, Math.min(2, Math.ceil(len * 0.3))));
  const step2 = advancePastPunct(Math.max(step1 + 1, Math.ceil(len * 0.6)));

  let revealLen: number;
  if (matchedChars < step1) revealLen = step1;
  else if (matchedChars < step2) revealLen = step2;
  else revealLen = len;

  // Guarantee strict forward progress in visible alphanumeric characters
  if (revealLen <= matchedChars) {
    revealLen = advancePastPunct(matchedChars + 1);
  }
  return cleanTarget.slice(0, Math.min(len, revealLen));
}

export interface PerWordSlotEvaluation {
  token: WordToken;
  typed: string;
  status: 'correct' | 'partial' | 'wrong' | 'pending';
}

/**
 * Evaluates independent per-word inline dictation slots so users can click and edit
 * ANY single mistyped word (e.g., fixing "one" -> "on" in "one bag") without ever
 * deleting subsequent words or suffering extra-word index desync.
 */
export function evaluatePerWordDictation(
  tokens: WordToken[],
  wordInputs: string[],
  activeIndex: number | null
): {
  slots: PerWordSlotEvaluation[];
  correctCount: number;
  totalCount: number;
  isComplete: boolean;
  accuracy: number;
} {
  let correctCount = 0;
  const slots: PerWordSlotEvaluation[] = tokens.map((token, idx) => {
    const typed = wordInputs[idx] ?? '';
    const trimmed = typed.trim();
    if (!trimmed) {
      return { token, typed, status: 'pending' };
    }
    if (isDictationWordMatch(trimmed, token.normalized)) {
      correctCount++;
      return { token, typed, status: 'correct' };
    }
    if (idx === activeIndex && isDictationWordPrefix(trimmed, token.normalized)) {
      return { token, typed, status: 'partial' };
    }
    return { token, typed, status: 'wrong' };
  });

  const totalCount = tokens.length;
  const isComplete = totalCount > 0 && correctCount === totalCount;
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  return { slots, correctCount, totalCount, isComplete, accuracy };
}

export interface ShadowingWordResult {
  token: WordToken;
  matched: boolean;
}

/**
 * Evaluates spoken Shadowing transcript against target sentence using exact Longest Common
 * Subsequence (LCS) dynamic programming so skipped, inserted, or repeated function words
 * ("the", "to", "a") always align optimally without cascading false errors.
 */
export function evaluateShadowing(
  targetText: string,
  spokenText: string
): {
  words: ShadowingWordResult[];
  score: number;
  matchedCount: number;
  totalCount: number;
} {
  const targetTokens = tokenizeSentence(targetText);
  const spokenNorms = tokenizeSentence(spokenText).map((t) => t.normalized);
  const n = targetTokens.length;
  const m = spokenNorms.length;

  if (n === 0) {
    return { words: [], score: 0, matchedCount: 0, totalCount: 0 };
  }

  // Pre-normalize apostrophe-stripped forms OUTSIDE the O(N*M) DP loop for ~10x faster shadowing scoring
  const targetNorms = targetTokens.map((t) => t.normalized);
  const targetNoApos = targetNorms.map((s) => s.replace(/'/g, ''));
  const spokenNoApos = spokenNorms.map((s) => s.replace(/'/g, ''));
  const fastMatch = (si: number, ti: number): boolean =>
    spokenNorms[si] === targetNorms[ti] ||
    (spokenNoApos[si].length > 0 && spokenNoApos[si] === targetNoApos[ti]);

  // dp[i][j] = length of LCS between targetTokens[i..] and spokenNorms[j..]
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    for (let j = m - 1; j >= 0; j--) {
      if (fastMatch(j, i)) {
        row[j] = nextRow[j + 1] + 1;
      } else {
        row[j] = nextRow[j] >= row[j + 1] ? nextRow[j] : row[j + 1];
      }
    }
  }

  const matchedFlags = new Uint8Array(n);
  let i = 0;
  let j = 0;
  let matchedCount = 0;
  while (i < n && j < m) {
    if (fastMatch(j, i) && dp[i][j] === dp[i + 1][j + 1] + 1) {
      matchedFlags[i] = 1;
      matchedCount++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const words: ShadowingWordResult[] = targetTokens.map((token, idx) => ({
    token,
    matched: matchedFlags[idx] === 1,
  }));

  const score = Math.round((matchedCount / n) * 100);
  return { words, score, matchedCount, totalCount: n };
}
