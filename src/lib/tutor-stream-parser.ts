/**
 * Speech-First Tagged Stream Parser for WordNest Real-Time AI Teacher.
 *
 * The LLM streams:
 *   <reply>Natural spoken Vietnamese + <en>English</en> reply...</reply>
 *   <actions>[ ... TeachingAction[] JSON ... ]</actions>
 *   <chips>["Quick reply 1", "Quick reply 2"]</chips>
 *
 * Because <reply> comes FIRST (un-escaped plain prose), the server can push
 * live text deltas in ~350ms and emit completed spoken clauses directly into
 * streaming TTS while the model is still finishing the rest of its reply and
 * generating on-paper <actions>.
 */

export interface StreamParserEvents {
  deltas: string[];
  clauses: string[];
}

export class SpeechFirstStreamParser {
  private fullBuffer = '';
  private replyEmittedLen = 0;
  private clausePending = '';
  private replyClosed = false;
  private usedFallbackMode = false;

  /**
   * Feeds a newly arrived LLM text chunk and returns any newly visible reply
   * text deltas and newly completed speech clauses ready for TTS.
   */
  public push(chunk: string): StreamParserEvents {
    const deltas: string[] = [];
    const clauses: string[] = [];
    if (!chunk) return { deltas, clauses };

    this.fullBuffer += chunk;
    if (this.replyClosed) return { deltas, clauses };

    const openIdx = this.fullBuffer.indexOf('<reply>');
    if (openIdx === -1) {
      // Fallback: if model ignored <reply> tag and started writing plain text (not JSON/tags)
      const trimmed = this.fullBuffer.trimStart();
      if (trimmed.length >= 16 && !trimmed.startsWith('<') && !trimmed.startsWith('{') && !trimmed.startsWith('```')) {
        const nextSlice = this.fullBuffer.slice(this.replyEmittedLen);
        if (nextSlice) {
          this.usedFallbackMode = true;
          this.replyEmittedLen = this.fullBuffer.length;
          this.appendReplyDelta(nextSlice, deltas, clauses, false);
        }
      }
      return { deltas, clauses };
    }

    // If fallback emitted preamble text before <reply> appeared, reset offset so we don't skip inside <reply>
    if (this.usedFallbackMode) {
      this.usedFallbackMode = false;
      this.replyEmittedLen = 0;
    }

    const contentStart = openIdx + '<reply>'.length;
    const closeIdx = this.fullBuffer.indexOf('</reply>', contentStart);

    // Hold back potential partial "</reply>" suffix (up to 8 chars) until confirmed
    let safeEnd: number;
    if (closeIdx !== -1) {
      safeEnd = closeIdx;
      this.replyClosed = true;
    } else {
      const tailHold = this.computePartialCloseHold(this.fullBuffer, '</reply>');
      safeEnd = Math.max(contentStart, this.fullBuffer.length - tailHold);
    }

    const alreadyAbs = contentStart + this.replyEmittedLen;
    if (safeEnd > alreadyAbs) {
      const nextSlice = this.fullBuffer.slice(alreadyAbs, safeEnd);
      this.replyEmittedLen = safeEnd - contentStart;
      this.appendReplyDelta(nextSlice, deltas, clauses, this.replyClosed);
    } else if (this.replyClosed) {
      this.flushPendingClause(clauses);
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
    this.flushPendingClause(remainingClauses);

    let replyText = '';
    const replyMatch = this.fullBuffer.match(/<reply>([\s\S]*?)(?:<\/reply>|$)/i);
    if (replyMatch?.[1]) {
      replyText = replyMatch[1].trim();
    } else if (!this.fullBuffer.trimStart().startsWith('{')) {
      const beforeTag = this.fullBuffer.split(/<voice>|<actions>|<chips>/i)[0] || '';
      replyText = beforeTag.replace(/<\/?reply>/gi, '').trim();
    }

    let voiceScript = '';
    const voiceMatch = this.fullBuffer.match(/<voice>([\s\S]*?)<\/voice>/i);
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

  private appendReplyDelta(
    delta: string,
    deltas: string[],
    clauses: string[],
    isFinal: boolean
  ): void {
    if (!delta) return;
    // Strip <en> tags only for display delta? Keep clean display without raw <en> tags!
    const cleanDelta = delta.replace(/<\/?en>/gi, '');
    if (cleanDelta) deltas.push(cleanDelta);

    this.clausePending += delta;
    // Extract completed sentences (avoiding splitting inside an unclosed <en> tag)
    while (true) {
      const openEn = this.clausePending.lastIndexOf('<en>');
      const closeEn = this.clausePending.lastIndexOf('</en>');
      if (openEn > closeEn) break; // Wait for closing </en>

      const boundary = findClauseBoundary(this.clausePending);
      if (boundary === -1) break;

      const emitted = this.clausePending.slice(0, boundary).trim();
      this.clausePending = this.clausePending.slice(boundary).trimStart();
      if (emitted.length >= 2) {
        clauses.push(emitted);
      }
    }

    if (isFinal) {
      this.flushPendingClause(clauses);
    }
  }

  private flushPendingClause(clauses: string[]): void {
    const rest = this.clausePending.trim();
    this.clausePending = '';
    if (rest.length >= 2) {
      clauses.push(rest);
    }
  }
}

function findClauseBoundary(text: string): number {
  if (text.length < 18) return -1;
  // Sentence-ending punctuation followed by whitespace (avoid Mr./Ms./Dr./e.g./i.e.)
  const sentenceRe = /([.!?…])(?=\s+)/g;
  let m: RegExpExecArray | null;
  while ((m = sentenceRe.exec(text)) !== null) {
    const idx = m.index + m[1].length;
    const prefix = text.slice(Math.max(0, m.index - 5), m.index + 1);
    if (/\b(?:Mr|Mrs|Ms|Dr|Prof|vs|etc|e\.g|i\.e)\.$/i.test(prefix)) continue;
    if (idx >= 18) return idx;
  }
  // Long clause break on comma / semicolon / em-dash after 68+ chars so first audio starts fast
  if (text.length >= 75) {
    const clauseRe = /([,;—–])(?=\s+)/g;
    while ((m = clauseRe.exec(text)) !== null) {
      const idx = m.index + m[1].length;
      if (idx >= 48) return idx;
    }
  }
  return -1;
}

export function sanitizeSpokenVoiceScript(raw: string): string {
  return String(raw || '')
    .replace(/<\/?en>/gi, '')
    .replace(/[*_`#~•]+/g, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 620);
}

/**
 * Distills a concise, natural spoken summary from a longer chat board reply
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
  if (clean.length <= 360) return clean;
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  const picked: string[] = [];
  let len = 0;
  for (const s of sentences) {
    if (len + s.length > 420 && picked.length >= 2) break;
    picked.push(s);
    len += s.length + 1;
    if (picked.length >= 4) break;
  }
  return picked.join(' ').slice(0, 480).trim();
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
