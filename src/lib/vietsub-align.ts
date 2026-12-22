import type { CaptionTrackLike } from './server-cache.ts';
import type { TranscriptSegment } from '../types/wordnest.ts';

export interface RawCaption {
  start: number;
  dur: number;
  text: string;
}

const STAGE_CUE_RE =
  /\((?:laughter|applause|music(?:\s+playing)?|sighs?|cheering|singing|whistles?|screaming|audience|higher\s+pitch|loud|soft|whispering|silence|coughs?|groans?|chuckles?|giggles?|gasps?|sniffs?|clears?\s+throat|clapping|beeps?|bell|gun\s*shots?|tense\s+music|dramatic\s+music|upbeat\s+music|sound\s+effects?|inaudible|crosstalk|crowd\s+[^)]{1,30}|contestants?\s+[^)]{1,30}|speaking\s+[^)]{1,25})\)/gi;

const DANGLING_END_WORDS = new Set([
  'the',
  'a',
  'an',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'from',
  'into',
  'about',
  'as',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'can',
  'could',
  'should',
  'may',
  'might',
  'must',
  'my',
  'your',
  'his',
  'her',
  'our',
  'their',
  'this',
  'that',
  'these',
  'those',
  'not',
  "don't",
  "doesn't",
  "didn't",
  "won't",
  "can't",
  "wouldn't",
  "couldn't",
  "shouldn't",
  "i'm",
  "you're",
  "we're",
  "they're",
  "he's",
  "she's",
  "it's",
  'and',
  'or',
  'but',
  'because',
  'if',
  'when',
  'while',
  'which',
  'who',
]);

const CLAUSE_STARTERS = new Set([
  'and',
  'but',
  'so',
  'because',
  'when',
  'while',
  'if',
  'though',
  'although',
  'however',
  'since',
  'unless',
  'until',
  'then',
  'well',
  'now',
  'actually',
  'basically',
  'instead',
  'therefore',
  'which',
  'who',
  'where',
  'before',
  'after',
]);

function safeFromCodePoint(cp: number): string {
  if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff) return '';
  try {
    return String.fromCodePoint(cp);
  } catch {
    return '';
  }
}

/**
 * Cleans raw YouTube XML/JSON3 caption text safely:
 * 1. Strips real XML/HTML tags BEFORE decoding &lt;/&gt; so literal "< 5 and y >" text is preserved.
 * 2. Decodes &amp; LAST to prevent double-unescaping.
 * 3. Removes zero-width characters, music notes, speaker chevrons, and bracketed sound/speaker cues.
 */
export function cleanCaptionText(str: string): string {
  return String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => safeFromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => safeFromCodePoint(parseInt(num, 10)))
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/[♪♫]/g, ' ')
    .replace(/>>\s*/g, '')
    .replace(/\[[^\]]{1,45}\]/g, ' ')
    .replace(STAGE_CUE_RE, ' ')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isNoiseCaption(text: string): boolean {
  if (!text) return true;
  if (
    /^(Transcriber|Reviewer|Translator|Subtitles|Caption|Người dịch|Biên dịch|Phụ đề|Hiệu đính|Dịch giả)\s*:/i.test(
      text
    )
  ) {
    return true;
  }
  // Non-greedy single bracketed tag only — never drops "(Laughing) Hello there (smiles)"
  if (/^\[[^\]]+\]$|^\([^)]+\)$/.test(text)) return true;
  if (/^[\s♪♫\-–—.,!?;:'"()[\]]+$/.test(text)) return true;
  return false;
}

/**
 * Deduplicates exact consecutive repeats and rolling ASR overlapping prefixes.
 */
export function dedupeRollingRawCaptions(raw: RawCaption[]): RawCaption[] {
  const cleaned: RawCaption[] = [];
  for (const item of raw) {
    if (!Number.isFinite(item.start) || item.start < -5) continue;
    const text = item.text.trim();
    if (!text) continue;
    const start = Math.max(0, item.start);
    const dur = Number.isFinite(item.dur) && item.dur > 0.05 ? Math.min(item.dur, 25) : 2.5;

    const prev = cleaned[cleaned.length - 1];
    if (prev) {
      const prevLow = prev.text.toLowerCase();
      const curLow = text.toLowerCase();
      // Exact consecutive duplicate within 5 seconds
      if (curLow === prevLow && start - prev.start < 5) {
        prev.dur = Math.max(prev.dur, start + dur - prev.start);
        continue;
      }
      // Rolling ASR cumulative caption: current starts with previous full text
      if (curLow.startsWith(prevLow + ' ') && start - prev.start < 6) {
        const suffix = text.slice(prev.text.length).trim();
        if (suffix) {
          cleaned.push({ start, dur, text: suffix });
        }
        continue;
      }
    }

    cleaned.push({ start, dur, text });
  }
  return cleaned;
}

function lastNormalizedWord(text: string): string {
  const parts = text.trim().split(/\s+/);
  const last = parts[parts.length - 1] || '';
  return last.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, '');
}

function firstNormalizedWord(text: string): string {
  const first = text.trim().split(/\s+/)[0] || '';
  return first.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, '');
}

/**
 * Merges raw YouTube cues into natural, clause-respecting sentences.
 * Fixes ASR unpunctuated mid-clause cuts so both dictation AND Vietnamese translation stay accurate.
 */
export function mergeIntoSentences(raw: RawCaption[]): TranscriptSegment[] {
  const cues = dedupeRollingRawCaptions(raw);
  const segments: TranscriptSegment[] = [];
  let bufText = '';
  let bufStart = 0;
  let bufEnd = 0;

  const flush = (nextStart?: number) => {
    const clean = bufText.replace(/\s+/g, ' ').trim();
    bufText = '';
    const safeStart = Math.max(0, bufStart);
    const safeBufEnd = bufEnd;
    bufStart = 0;
    bufEnd = 0;
    if (!clean) return;

    const rawEnd = Math.max(safeStart + 1.0, safeBufEnd);
    const clampedEnd =
      typeof nextStart === 'number' && nextStart > safeStart + 0.6
        ? Math.min(rawEnd, nextStart + 0.12)
        : rawEnd;
    segments.push({
      id: `seg-${segments.length + 1}`,
      start: Number(safeStart.toFixed(2)),
      end: Number(Math.max(safeStart + 0.8, clampedEnd).toFixed(2)),
      text: clean,
    });
  };

  for (let i = 0; i < cues.length; i++) {
    const item = cues[i];
    if (!bufText) {
      bufStart = item.start;
      bufEnd = item.start;
    }
    bufText = bufText ? `${bufText} ${item.text}` : item.text;

    const nextItem = i + 1 < cues.length ? cues[i + 1] : null;
    const effectiveCueEnd = nextItem
      ? Math.min(item.start + item.dur, Math.max(item.start + 0.4, nextItem.start))
      : item.start + item.dur;
    bufEnd = Math.max(bufEnd, effectiveCueEnd);

    const trimmed = bufText.trim();
    const wordCount = trimmed.split(/\s+/).length;
    const elapsed = bufEnd - bufStart;
    const endsSentence = /[.!?]["'”’)]?$/.test(trimmed);
    const endsCommaOrColon = /[,;:—–]["']?$/.test(trimmed);
    // Compute pause gap against effectiveCueEnd (not raw inflated ASR display duration)
    const nextGap = nextItem ? nextItem.start - effectiveCueEnd : 0;

    const trailingWord = lastNormalizedWord(trimmed);
    const isDangling = DANGLING_END_WORDS.has(trailingWord);
    const nextStarter = nextItem ? firstNormalizedWord(nextItem.text) : '';
    const nextStartsClause = CLAUSE_STARTERS.has(nextStarter);

    const shouldFlush =
      (endsSentence && wordCount >= 4) ||
      (nextGap > 1.2 && wordCount >= 3) ||
      (nextGap > 0.55 && wordCount >= 6 && !isDangling) ||
      (endsCommaOrColon && wordCount >= 11 && !isDangling) ||
      (wordCount >= 11 && nextStartsClause && !isDangling) ||
      (wordCount >= 15 && !isDangling) ||
      wordCount >= 21 ||
      (elapsed >= 9.5 && !isDangling) ||
      elapsed >= 11.5;

    if (shouldFlush) {
      flush(nextItem?.start);
    }
  }
  flush();
  return segments;
}

/**
 * Selects a human-authored (manual) Vietnamese caption track if available on YouTube.
 * Deliberately skips ASR Vietnamese tracks so we never attach low-quality auto-captions.
 */
export function pickVietnameseCaptionTrack<T extends CaptionTrackLike>(tracks: T[]): T | null {
  if (!tracks?.length) return null;
  const isVi = (code: string) => {
    const norm = (code || '').toLowerCase();
    return norm === 'vi' || norm.startsWith('vi-') || norm.startsWith('vi_');
  };
  return tracks.find((t) => isVi(t.languageCode) && t.kind !== 'asr') || null;
}

/**
 * Aligns human-authored Vietnamese YouTube cues onto English dictation segments by maximum timestamp overlap.
 * Includes strict sync-sanity guards so time-shifted community tracks (e.g. TED Talks with added intro bumpers)
 * are safely rejected instead of attaching mismatched Vietnamese sentences.
 */
export function alignVietnameseCaptions(
  enSegments: TranscriptSegment[],
  viCues: RawCaption[]
): TranscriptSegment[] {
  if (!enSegments.length || !viCues.length) return enSegments;
  const cleanVi = [...dedupeRollingRawCaptions(viCues)].sort((a, b) => a.start - b.start);
  if (!cleanVi.length) return enSegments;

  // Guard 1: Verify both tracks share the same timeline (no intro-bumper shift / different video edit)
  const enFirstStart = enSegments[0].start;
  const enLastEnd = enSegments[enSegments.length - 1].end;
  const viFirstStart = cleanVi[0].start;
  const viLastCue = cleanVi[cleanVi.length - 1];
  const viLastEnd = viLastCue.start + viLastCue.dur;

  if (Math.abs(enFirstStart - viFirstStart) > 2.5 || Math.abs(enLastEnd - viLastEnd) > 4.5) {
    return enSegments;
  }

  const buckets: string[][] = enSegments.map(() => []);
  // Two-pointer window over sorted `enSegments` reduces alignment from O(N*M) to O(N+M)
  let segCursor = 0;

  for (const cue of cleanVi) {
    const cueStart = cue.start;
    const cueEnd = Math.max(cueStart + 0.2, cueStart + cue.dur);
    const cueMid = (cueStart + cueEnd) / 2;

    while (segCursor < enSegments.length && enSegments[segCursor].end < cueStart - 0.35) {
      segCursor++;
    }

    let bestIdx = -1;
    let bestOverlap = 0;

    for (let i = segCursor; i < enSegments.length; i++) {
      const seg = enSegments[i];
      if (seg.start > cueEnd + 0.35) break;
      const overlap = Math.min(seg.end, cueEnd) - Math.max(seg.start, cueStart);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestIdx = i;
      }
    }

    // Fallback: match nearest segment containing the cue midpoint within ±0.35s
    if (bestIdx === -1) {
      let bestDist = Infinity;
      for (let i = segCursor; i < enSegments.length; i++) {
        const seg = enSegments[i];
        if (seg.start > cueMid + 0.35) break;
        if (cueMid >= seg.start - 0.35 && cueMid <= seg.end + 0.35) {
          const segMid = (seg.start + seg.end) / 2;
          const dist = Math.abs(cueMid - segMid);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
      }
    }

    if (bestIdx !== -1) {
      const bucket = buckets[bestIdx];
      const prevText = bucket[bucket.length - 1];
      if (!prevText || prevText.toLowerCase() !== cue.text.toLowerCase()) {
        bucket.push(cue.text);
      }
    }
  }

  // Guard 2: Require >= 70% segment coverage & sane total character ratio
  let matchedCount = 0;
  let totalEnChars = 0;
  let totalViChars = 0;
  for (let i = 0; i < enSegments.length; i++) {
    const joined = buckets[i].join(' ').replace(/\s+/g, ' ').trim();
    if (joined) {
      matchedCount++;
      totalEnChars += enSegments[i].text.length;
      totalViChars += joined.length;
    }
  }
  const coverage = matchedCount / enSegments.length;
  const charRatio = totalEnChars > 0 ? totalViChars / totalEnChars : 0;
  if (coverage < 0.7 || charRatio < 0.35 || charRatio > 3.0) {
    return enSegments;
  }

  return enSegments.map((seg, idx) => {
    const joined = buckets[idx].join(' ').replace(/\s+/g, ' ').trim();
    if (!joined) return seg;
    return {
      ...seg,
      vi: joined,
      viSource: 'youtube',
    };
  });
}

/**
 * Truncates text cleanly without splitting UTF-16 surrogate pairs (prevents URIError in encodeURIComponent).
 */
export function sanitizeTranslateText(raw: string, maxLen = 1000): string {
  const cleaned = String(raw || '')
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;

  let end = maxLen;
  // Avoid leaving a dangling high surrogate at slice boundary
  const lastCode = cleaned.charCodeAt(end - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    end -= 1;
  }
  const sliced = cleaned.slice(0, end);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > Math.floor(maxLen * 0.6) ? sliced.slice(0, lastSpace) : sliced).trim();
}

const MYMEMORY_ERROR_MARKERS = [
  'MYMEMORY WARNING',
  'QUERY LENGTH LIMIT',
  'INVALID LANGUAGE PAIR',
  'PLEASE SELECT TWO DISTINCT LANGUAGES',
  'NO QUERY SPECIFIED',
];

/**
 * Strictly validates a MyMemory API JSON payload to reject error strings and low-confidence fuzzy TM garbage.
 */
export function isValidMyMemoryTranslation(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as {
    responseStatus?: number | string;
    quotaFinished?: boolean;
    responseData?: { translatedText?: unknown; match?: unknown };
  };
  if (obj.quotaFinished === true) return null;
  const statusNum = Number(obj.responseStatus);
  if (Number.isFinite(statusNum) && statusNum !== 200) return null;

  const rawTr = obj.responseData?.translatedText;
  if (typeof rawTr !== 'string') return null;
  const trimmed = rawTr.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  if (MYMEMORY_ERROR_MARKERS.some((marker) => upper.includes(marker))) return null;

  const matchScore = obj.responseData?.match;
  if (typeof matchScore === 'number' && Number.isFinite(matchScore) && matchScore < 0.65) {
    return null;
  }
  return trimmed;
}

/**
 * Layer 2 rescue: When a YouTube video has NO English track at all, picks ONLY
 * human-authored (`kind !== 'asr'`) non-English tracks (preferring Vietnamese first).
 * NEVER picks non-English ASR tracks (`ja:asr`, `de:asr`, `pl:asr`, etc.) because YouTube
 * frequently misdetects accented/music English audio as another language, and translating
 * wrong-language ASR via `tlang=en` produces phonetic gibberish ("pou dou dou...").
 */
export function pickFallbackNonEnglishTrack<
  T extends { languageCode: string; kind?: string; baseUrl?: string },
>(tracks: T[]): T | null {
  const validManual = tracks.filter(
    (t) =>
      t &&
      t.baseUrl &&
      t.languageCode &&
      t.kind !== 'asr' &&
      !t.languageCode.toLowerCase().startsWith('en')
  );
  if (!validManual.length) return null;

  const isVi = (t: T) => t.languageCode.toLowerCase().startsWith('vi');
  return validManual.find((t) => isVi(t)) || validManual[0];
}

/**
 * Sanity-checks whether a downloaded caption cue array is genuinely usable speech
 * rather than a mis-detected ASR stub (e.g., YouTube labeling a 77s English clip as
 * German ASR with 1 garbled 4-word cue).
 */
export function isUsableCaptionSet(cues: RawCaption[], durationSec?: number): boolean {
  if (!cues.length) return false;
  const totalWords = cues.reduce(
    (sum, c) => sum + c.text.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  if (totalWords < 3) return false;
  const dur = typeof durationSec === 'number' && Number.isFinite(durationSec) ? durationSec : 0;
  // For videos >= 40s, a valid speech transcript should have at least ~8 words across >= 2 cues
  if (dur >= 40 && (totalWords < 8 || cues.length < 2)) {
    return false;
  }
  return true;
}

/**
 * Detects garbled ASR phonetic gibberish (e.g. "pou dou dou n base is my blog ender ender to do do do")
 * or abnormally sparse transcripts where YouTube missed most of a video's speech.
 */
export function isGibberishOrSparseTranscript(
  segments: Array<{ text: string }>,
  durationSec?: number
): boolean {
  if (!segments.length) return true;

  let totalWords = 0;
  let consecutiveRepeats = 0;
  let stutterSegments = 0;

  for (const seg of segments) {
    const words = String(seg.text || '')
      .toLowerCase()
      .replace(/[^a-z0-9'\s-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (!words.length) continue;

    totalWords += words.length;
    let segRepeats = 0;
    for (let i = 1; i < words.length; i++) {
      if (words[i] === words[i - 1]) {
        consecutiveRepeats++;
        segRepeats++;
      }
    }
    if (segRepeats >= 2) {
      stutterSegments++;
    }
  }

  if (totalWords < 3) return true;
  // Abnormal phonetic stutter/repetition (e.g., "dou dou ... ender ender ... do do do")
  if (totalWords >= 12 && consecutiveRepeats / totalWords >= 0.14) {
    return true;
  }
  if (stutterSegments >= 2 && stutterSegments / segments.length >= 0.25) {
    return true;
  }

  // Abnormally sparse coverage on videos >= 90s (normal spoken English is ~110-160 WPM; <22 WPM = broken)
  const dur = typeof durationSec === 'number' && Number.isFinite(durationSec) ? durationSec : 0;
  if (dur >= 90) {
    const wordsPerMin = totalWords / (dur / 60);
    if (wordsPerMin < 22) {
      return true;
    }
  }

  return false;
}

/**
 * Parses Gemini multimodal timestamps in `"MM:SS"`, `"HH:MM:SS"`, `"MM:SS.ms"` string form
 * OR plain numeric seconds into seconds.
 */
export function parseAiTimestampSec(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : Number.NaN;
  }
  if (typeof value !== 'string') return Number.NaN;
  const trimmed = value.trim();
  if (!trimmed) return Number.NaN;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => Number(p.trim()));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return Number.NaN;
    if (parts.length === 2) {
      return parts[0] * 60 + parts[1];
    }
    if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    return Number.NaN;
  }

  const numeric = Number(trimmed.replace(/s$/i, ''));
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : Number.NaN;
}

/**
 * Layer 3 sanitizer: Validates, cleans, sorts, and clamps AI-generated multimodal
 * YouTube audio transcript segments so malformed timestamps or empty lines never leak into UI.
 */
export function sanitizeAiTranscriptSegments(
  rawSegments: unknown,
  durationSec?: number
): TranscriptSegment[] {
  if (!Array.isArray(rawSegments)) return [];
  const maxDur =
    typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 5
      ? durationSec + 2
      : 7200;

  interface CandidateSeg {
    start: number;
    end: number;
    text: string;
    vi?: string;
  }

  const candidates: CandidateSeg[] = [];
  for (const item of rawSegments) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawStart = parseAiTimestampSec(obj.start);
    const rawEnd = parseAiTimestampSec(obj.end);
    const text = cleanCaptionText(typeof obj.text === 'string' ? obj.text : '');
    if (!text || isNoiseCaption(text)) continue;
    if (!Number.isFinite(rawStart) || rawStart < 0 || rawStart > maxDur) continue;

    const start = Math.max(0, rawStart);
    const fallbackEnd = Math.min(maxDur, start + Math.max(1.5, text.split(/\s+/).length * 0.42));
    const end =
      Number.isFinite(rawEnd) && rawEnd > start + 0.35
        ? Math.min(maxDur, rawEnd)
        : fallbackEnd;

    const rawVi = typeof obj.vi === 'string' ? sanitizeTranslateText(obj.vi, 500) : '';
    candidates.push({
      start,
      end: Math.max(start + 0.5, end),
      text,
      ...(rawVi ? { vi: rawVi } : {}),
    });
  }

  candidates.sort((a, b) => a.start - b.start || a.end - b.end);

  // Deduplicate first so overlap clamping always compares against the real next segment
  const deduped: CandidateSeg[] = [];
  for (const cur of candidates) {
    const prev = deduped[deduped.length - 1];
    if (
      prev &&
      prev.text.toLowerCase() === cur.text.toLowerCase() &&
      Math.abs(cur.start - prev.start) < 2
    ) {
      continue;
    }
    deduped.push(cur);
  }

  const out: TranscriptSegment[] = [];
  for (let i = 0; i < deduped.length; i++) {
    const cur = deduped[i];
    const next = i + 1 < deduped.length ? deduped[i + 1] : null;
    const clampedEnd =
      next && next.start > cur.start + 0.6 ? Math.min(cur.end, next.start + 0.1) : cur.end;

    out.push({
      id: `seg-${out.length + 1}`,
      start: Number(cur.start.toFixed(2)),
      end: Number(Math.max(cur.start + 0.5, clampedEnd).toFixed(2)),
      text: cur.text,
      ...(cur.vi ? { vi: cur.vi, viSource: 'ai' as const } : {}),
    });
  }

  return out;
}
