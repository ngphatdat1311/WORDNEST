/**
 * Real-Time Voice-First + Simultaneous Whiteboard Stream Parser for WordNest 1-on-1 Tutor.
 *
 * Preferred streaming order (instant voice start while whiteboard writes live!):
 *   <voice>Natural spoken 3-4 sentences with <en>English phrase</en>...</voice>
 *   <reply>Structured whiteboard notes (Transcript / Chốt đáp án / Mẹo tránh bẫy / Mở rộng)...</reply>
 *   <actions>[ ... subtle LaTeX evidence highlights ... ]</actions>
 *   <chips>["Quick follow-up 1", "Quick follow-up 2"]</chips>
 *
 * Also supports legacy <reply> before <voice> gracefully!
 * - Clauses for live TTS are emitted ONLY from <voice> (so the teacher speaks naturally
 *   and NEVER reads raw markdown/bullets from the whiteboard!).
 * - Text deltas for the chat whiteboard are emitted ONLY from <reply> (cleanly stripped of <en>).
 */

export interface StreamParserEvents {
  deltas: string[];
  clauses: string[];
}

const FALLBACK_PROSE_MIN_CHARS = 80;
const STRUCTURAL_OPEN_TAGS = ['<reply>', '<voice>', '<actions>', '<chips>'] as const;

export class SpeechFirstStreamParser {
  private fullBuffer = '';
  private voiceEmittedLen = 0;
  private voiceClosed = false;
  private voiceClausePending = '';

  private replyEmittedLen = 0;
  private replyClosed = false;
  private usedFallbackMode = false;
  private fallbackEmittedText = '';
  private pendingFallbackOverlapTrim = false;

  public push(chunk: string): StreamParserEvents {
    const deltas: string[] = [];
    const clauses: string[] = [];
    if (!chunk) return { deltas, clauses };

    this.fullBuffer += chunk;
    const lowerBuf = this.fullBuffer.toLowerCase();

    // 1. Stream spoken clauses from <voice>...</voice> the instant each sentence finishes!
    if (!this.voiceClosed) {
      const vOpen = lowerBuf.indexOf('<voice>');
      if (vOpen !== -1) {
        const vStart = vOpen + '<voice>'.length;
        const vClose = lowerBuf.indexOf('</voice>', vStart);
        let vSafeEnd: number;
        if (vClose !== -1) {
          vSafeEnd = vClose;
          this.voiceClosed = true;
        } else {
          const hold = this.computePartialCloseHold(this.fullBuffer, '</voice>');
          vSafeEnd = Math.max(vStart, this.fullBuffer.length - hold);
        }

        const alreadyAbs = vStart + this.voiceEmittedLen;
        if (vSafeEnd > alreadyAbs) {
          const slice = this.fullBuffer.slice(alreadyAbs, vSafeEnd);
          this.voiceEmittedLen = vSafeEnd - vStart;
          this.appendVoiceClauses(slice, clauses, this.voiceClosed);
        } else if (this.voiceClosed) {
          this.flushPendingVoiceClause(clauses);
        }
      }
    }

    // 2. Stream visual whiteboard notes from <reply>...</reply> simultaneously!
    if (!this.replyClosed) {
      const rOpen = lowerBuf.indexOf('<reply>');
      if (rOpen === -1) {
        // Fallback ONLY if model ignored tags completely and streamed enough plain prose
        // without any structural tag prefix (<reply, <voice, <actions, <chips).
        const trimmed = this.fullBuffer.trimStart();
        const trimmedLower = trimmed.toLowerCase();
        const hasStructuralTag =
          trimmedLower.includes('<reply') ||
          trimmedLower.includes('<voice') ||
          trimmedLower.includes('<actions') ||
          trimmedLower.includes('<chips');
        if (
          !hasStructuralTag &&
          (this.usedFallbackMode || trimmed.length >= FALLBACK_PROSE_MIN_CHARS) &&
          !trimmed.startsWith('<') &&
          !trimmed.startsWith('{') &&
          !trimmed.startsWith('```')
        ) {
          const hold = this.computePartialTagHold(this.fullBuffer, STRUCTURAL_OPEN_TAGS);
          const safeEnd = Math.max(this.replyEmittedLen, this.fullBuffer.length - hold);
          if (safeEnd > this.replyEmittedLen) {
            const nextSlice = this.fullBuffer.slice(this.replyEmittedLen, safeEnd);
            this.usedFallbackMode = true;
            this.replyEmittedLen = safeEnd;
            const cleanDelta = nextSlice.replace(/<\/?en>/gi, '');
            if (cleanDelta) {
              this.fallbackEmittedText += cleanDelta;
              deltas.push(cleanDelta);
            }
          }
        }
        return { deltas, clauses };
      }

      if (this.usedFallbackMode) {
        this.usedFallbackMode = false;
        this.replyEmittedLen = 0;
        this.pendingFallbackOverlapTrim = this.fallbackEmittedText.trim().length > 0;
      }

      const rStart = rOpen + '<reply>'.length;
      const rClose = lowerBuf.indexOf('</reply>', rStart);
      let rSafeEnd: number;
      if (rClose !== -1) {
        rSafeEnd = rClose;
        this.replyClosed = true;
      } else {
        const hold = this.computePartialTagHold(this.fullBuffer, ['</reply>', '<en>', '</en>']);
        rSafeEnd = Math.max(rStart, this.fullBuffer.length - hold);
      }

      if (this.pendingFallbackOverlapTrim) {
        const availRaw = this.fullBuffer.slice(rStart, rSafeEnd);
        const availClean = availRaw.replace(/<\/?en>/gi, '');
        const availTrim = availClean.trimStart();
        const emittedTrimmed = this.fallbackEmittedText.trim();

        if (
          !this.replyClosed &&
          availTrim.length < emittedTrimmed.length &&
          emittedTrimmed.startsWith(availTrim)
        ) {
          // Wait for more bytes to confirm whether <reply> duplicates the fallback opening
          return { deltas, clauses };
        }

        this.pendingFallbackOverlapTrim = false;
        if (availTrim.startsWith(emittedTrimmed)) {
          this.replyEmittedLen = this.findRawIndexAfterCleanPrefix(availRaw, emittedTrimmed.length);
        } else if (this.replyClosed && availTrim.length > 0 && emittedTrimmed.startsWith(availTrim)) {
          this.replyEmittedLen = rSafeEnd - rStart;
        }
      }

      const alreadyAbs = rStart + this.replyEmittedLen;
      if (rSafeEnd > alreadyAbs) {
        const nextSlice = this.fullBuffer.slice(alreadyAbs, rSafeEnd);
        this.replyEmittedLen = rSafeEnd - rStart;
        const cleanDelta = nextSlice.replace(/<\/?en>/gi, '');
        if (cleanDelta) deltas.push(cleanDelta);
        // Backwards-compatible fallback: if no <voice> tag exists in this stream, emit clauses from <reply>
        if (lowerBuf.indexOf('<voice>') === -1) {
          this.appendVoiceClauses(nextSlice, clauses, this.replyClosed);
        }
      } else if (this.replyClosed && lowerBuf.indexOf('<voice>') === -1) {
        this.flushPendingVoiceClause(clauses);
      }
    }

    return { deltas, clauses };
  }

  public finalize(): {
    replyText: string;
    voiceScript: string;
    actionsRaw: unknown;
    chipsRaw: unknown;
    remainingClauses: string[];
  } {
    const remainingClauses: string[] = [];
    this.flushPendingVoiceClause(remainingClauses);

    let replyText = '';
    const replyMatch = this.fullBuffer.match(/<reply>([\s\S]*?)(?:<\/reply>|$)/i);
    if (replyMatch?.[1]) {
      replyText = replyMatch[1].replace(/<\/?en>/gi, '').trim();
    } else if (!this.fullBuffer.trimStart().startsWith('{')) {
      const strippedVoice = this.fullBuffer.replace(/<voice>[\s\S]*?<\/voice>/gi, '');
      const beforeTag = strippedVoice.split(/<actions>|<chips>/i)[0] || '';
      replyText = beforeTag.replace(/<\/?reply>|<\/?en>/gi, '').trim();
    }

    let voiceScript = '';
    const voiceMatch = this.fullBuffer.match(/<voice>([\s\S]*?)(?:<\/voice>|$)/i);
    if (voiceMatch?.[1]) {
      voiceScript = sanitizeSpokenVoiceScript(voiceMatch[1]);
    }
    if (!voiceScript && replyText) {
      voiceScript = distillSpokenVoiceFallback(replyText);
    }

    let actionsRaw: unknown = [];
    const actionsMatch = this.fullBuffer.match(/<actions>([\s\S]*?)<\/actions>/i);
    if (actionsMatch?.[1]) {
      actionsRaw = safeParseJsonArray(actionsMatch[1]);
    }

    let chipsRaw: unknown = [];
    const chipsMatch = this.fullBuffer.match(/<chips>([\s\S]*?)<\/chips>/i);
    if (chipsMatch?.[1]) {
      chipsRaw = safeParseJsonArray(chipsMatch[1]);
    }

    return { replyText, voiceScript, actionsRaw, chipsRaw, remainingClauses };
  }

  private computePartialCloseHold(buf: string, closeTag: string): number {
    for (let len = closeTag.length - 1; len >= 1; len--) {
      if (buf.endsWith(closeTag.slice(0, len))) {
        return len;
      }
    }
    return 0;
  }

  private computePartialTagHold(buf: string, tags: readonly string[]): number {
    const lowerBuf = buf.toLowerCase();
    let maxHold = 0;
    for (const tag of tags) {
      const h = this.computePartialCloseHold(lowerBuf, tag);
      if (h > maxHold) maxHold = h;
    }
    return maxHold;
  }

  private findRawIndexAfterCleanPrefix(raw: string, cleanCharsToSkip: number): number {
    let i = 0;
    // Skip leading whitespace before matching trimmed prefix
    while (i < raw.length && /\s/.test(raw[i])) {
      i++;
    }
    let skipped = 0;
    while (i < raw.length && skipped < cleanCharsToSkip) {
      if (raw.slice(i, i + 4).toLowerCase() === '<en>') {
        i += 4;
        continue;
      }
      if (raw.slice(i, i + 5).toLowerCase() === '</en>') {
        i += 5;
        continue;
      }
      i++;
      skipped++;
    }
    return i;
  }

  private appendVoiceClauses(delta: string, clauses: string[], isFinal: boolean): void {
    if (!delta) return;
    this.voiceClausePending += delta;

    // Emit completed sentences (never splitting inside an unclosed <en> tag, capped at 140 chars to prevent stall!)
    while (true) {
      const pendingLower = this.voiceClausePending.toLowerCase();
      const openEn = pendingLower.lastIndexOf('<en>');
      const closeEn = pendingLower.lastIndexOf('</en>');
      if (openEn > closeEn && this.voiceClausePending.length - openEn < 140) break;

      const boundary = findClauseBoundary(this.voiceClausePending);
      if (boundary === -1) break;

      const emitted = sanitizeSpokenVoiceScript(this.voiceClausePending.slice(0, boundary));
      this.voiceClausePending = this.voiceClausePending.slice(boundary).trimStart();
      if (emitted.length >= 6) {
        clauses.push(emitted);
      }
    }

    if (isFinal) {
      this.flushPendingVoiceClause(clauses);
    }
  }

  private flushPendingVoiceClause(clauses: string[]): void {
    const rest = sanitizeSpokenVoiceScript(this.voiceClausePending);
    this.voiceClausePending = '';
    if (rest.length >= 4) {
      clauses.push(rest);
    }
  }
}

function findClauseBoundary(text: string): number {
  if (text.length < 22) return -1;
  // Prefer crisp sentence-ending punctuation outside <en>...</en> so streamed clauses never split an <en> tag in half
  const sentenceRe = /([.!?…])(?=\s+)/g;
  let m: RegExpExecArray | null;
  while ((m = sentenceRe.exec(text)) !== null) {
    const idx = m.index + m[1].length;
    const before = text.slice(0, m.index);
    const lastOpenEn = before.lastIndexOf('<en>');
    const lastCloseEn = before.lastIndexOf('</en>');
    if (lastOpenEn > lastCloseEn) continue;
    const prefix = text.slice(Math.max(0, m.index - 5), m.index + 1);
    if (/\b(?:Mr|Mrs|Ms|Dr|Prof|vs|etc|e\.g|i\.e)\.$/i.test(prefix)) continue;
    if (idx >= 22) return idx;
  }
  return -1;
}

export function sanitizeSpokenVoiceScript(raw: string): string {
  return String(raw || '')
    .replace(/[*_`#~•]+/g, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2200);
}

/**
 * Splits a full spoken voice lecture into natural sentence clauses (never breaking inside `<en>...</en>`)
 * so replay starts playing within <1s and never truncates long 40-60s mentor explanations.
 */
export function splitSpokenScriptIntoClauses(script: string): string[] {
  const clean = sanitizeSpokenVoiceScript(script);
  if (!clean) return [];
  const clauses: string[] = [];
  let remaining = clean;
  while (remaining.length > 0) {
    const boundary = findClauseBoundary(remaining);
    if (boundary === -1) {
      if (remaining.trim().length >= 4) clauses.push(remaining.trim());
      break;
    }
    const piece = remaining.slice(0, boundary).trim();
    remaining = remaining.slice(boundary).trimStart();
    if (piece.length >= 6) clauses.push(piece);
  }
  return clauses.length > 0 ? clauses : [clean];
}

/**
 * Distills a rich, natural spoken explanation from a chat board reply
 * if the model omits the dedicated <voice>...</voice> tag.
 */
export function distillSpokenVoiceFallback(replyText: string): string {
  const clean = String(replyText || '')
    .replace(/<\/?en>/gi, '')
    .replace(/^#{1,4}\s+.*$/gm, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[*_`~•]+/g, '')
    .replace(/\(([A-D])\)/g, 'phương án $1')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= 1200) return clean;
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  const picked: string[] = [];
  let len = 0;
  for (const s of sentences) {
    if (len + s.length > 1350 && picked.length >= 5) break;
    picked.push(s);
    len += s.length + 1;
    if (picked.length >= 9) break;
  }
  return picked.join(' ').slice(0, 1450).trim();
}

function safeParseJsonArray(raw: string): unknown[] {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return [];
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }
}
