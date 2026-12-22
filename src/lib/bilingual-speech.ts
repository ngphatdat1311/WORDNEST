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

  private splitNaturalSentences(cleanText: string, maxLen = 260): string[] {
    const normalized = cleanText.replace(/\s+/g, ' ').trim();
    if (!normalized) return [];
    if (normalized.length <= maxLen) return [normalized];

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
    let current = '';
    const pushWithLimit = (seg: string) => {
      let rem = seg;
      while (rem.length > maxLen) {
        let cut = rem.lastIndexOf(', ', maxLen);
        if (cut < maxLen * 0.4) cut = rem.lastIndexOf(' ', maxLen);
        if (cut < 20) cut = maxLen;
        chunks.push(rem.slice(0, cut + 1).trim());
        rem = rem.slice(cut + 1).trim();
      }
      if (rem) chunks.push(rem);
    };

    for (const s of sentences) {
      if (!current) {
        if (s.length > maxLen) {
          pushWithLimit(s);
        } else {
          current = s;
        }
      } else if (current.length + 1 + s.length <= maxLen) {
        current += ' ' + s;
      } else {
        chunks.push(current);
        if (s.length > maxLen) {
          pushWithLimit(s);
          current = '';
        } else {
          current = s;
        }
      }
    }
    if (current) chunks.push(current);
    return chunks.length > 0 ? chunks : [normalized.slice(0, maxLen)];
  }

  private async fetchUnifiedAudio(
    text: string,
    voiceId: TeacherVoiceId,
    vieneuVoice: string,
    rate: number,
    signal: AbortSignal
  ): Promise<{ buf: ArrayBuffer; provider: string } | null> {
    const qs = new URLSearchParams({
      text,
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

  private computeTrimWindow(audioBuffer: AudioBuffer): { offset: number; duration: number } {
    const total = audioBuffer.duration;
    if (total < 0.25) return { offset: 0, duration: total };
    const ch = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const threshold = 0.008;
    const padSamples = Math.floor(sr * 0.035); // natural 35ms breath

    let startSample = 0;
    for (let i = 0; i < ch.length; i += 8) {
      if (Math.abs(ch[i]) > threshold) {
        startSample = Math.max(0, i - padSamples);
        break;
      }
    }
    let endSample = ch.length;
    for (let i = ch.length - 1; i > startSample; i -= 8) {
      if (Math.abs(ch[i]) > threshold) {
        endSample = Math.min(ch.length, i + padSamples);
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
    onMouthLevel?: (level: number) => void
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
        const { offset, duration } = this.computeTrimWindow(audioBuffer);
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
    const cleanText = stripSpeechMarkup(rawText);
    const sentences = this.splitNaturalSentences(cleanText, 240);
    if (sentences.length === 0) return;

    const voiceId: TeacherVoiceId = opts.voiceId || 'andrew_multi';
    const vieneuVoice = opts.vieneuVoice || 'Adam';
    const token = ++this.playToken;
    const controller = new AbortController();
    this.abortController = controller;
    this.activeOnMouthLevel = opts.onMouthLevel;
    this.activeOnSpeakingChange = opts.onSpeakingChange;
    opts.onSpeakingChange?.(true);

    try {
      const ctx = this.ensureAudioContext();
      // Priority lookahead-1 prefetch: always synthesize sentence 0 FIRST (zero priority inversion
      // on single-lock local VieNeu CPU!) and prefetch sentence i+1 only while sentence i plays.
      let nextFetchPromise: Promise<{ buf: ArrayBuffer; provider: string } | null> | null =
        this.fetchUnifiedAudio(sentences[0], voiceId, vieneuVoice, opts.rate, controller.signal);

      for (let i = 0; i < sentences.length; i++) {
        if (token !== this.playToken || controller.signal.aborted) break;
        const fetched = nextFetchPromise ? await nextFetchPromise : null;
        if (token !== this.playToken || controller.signal.aborted) break;

        // Immediately kick off prefetch for sentence i+1 before playing sentence i
        nextFetchPromise =
          i + 1 < sentences.length
            ? this.fetchUnifiedAudio(
                sentences[i + 1],
                voiceId,
                vieneuVoice,
                opts.rate,
                controller.signal
              )
            : null;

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
            await this.playBufferWithLipSync(ctx, decoded, clientRate, token, opts.onMouthLevel);
            continue;
          } catch {
            // Fall through to Web Speech if decoding fails
          }
        }
        // Use bilingual segment splitter for Web Speech fallback so English terms use en-US!
        const fallbackSegs = parseBilingualSegments(sentences[i]);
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

    const voiceId: TeacherVoiceId = opts.voiceId || 'andrew_multi';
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
              voiceId,
              vieneuVoice,
              opts.rate,
              controller.signal
            );
          }

          const fetched = await item.fetchPromise;
          if (token !== this.playToken || controller.signal.aborted) break;

          // Lookahead-1 prefetch for the next already-queued clause while playing current clause
          const peekNext = this.streamQueue[0];
          if (peekNext && !peekNext.fetchPromise) {
            peekNext.fetchPromise = this.fetchUnifiedAudio(
              peekNext.text,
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
              await this.playBufferWithLipSync(ctx, decoded, clientRate, token, opts.onMouthLevel);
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

    const clean = stripSpeechMarkup(rawClause).replace(/\s+/g, ' ').trim();
    if (!clean) return;

    const parts = this.splitNaturalSentences(clean, 220);
    const voiceId: TeacherVoiceId = this.streamOpts.voiceId || 'andrew_multi';
    const vieneuVoice = this.streamOpts.vieneuVoice || 'Adam';
    const signal = this.abortController.signal;

    for (const part of parts) {
      // Eagerly start fetching ONLY if nothing is currently playing/queued yet (zero priority inversion)
      const startImmediately = this.streamQueue.length === 0 && !this.activeSource;
      this.streamQueue.push({
        text: part,
        fetchPromise: startImmediately
          ? this.fetchUnifiedAudio(part, voiceId, vieneuVoice, this.streamOpts.rate, signal)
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
