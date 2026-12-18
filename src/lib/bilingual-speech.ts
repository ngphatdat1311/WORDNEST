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

  public stop(): void {
    this.playToken += 1;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.activeSource) {
      try {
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

    const sentences = normalized.split(/(?<=[.!?])\s+/).filter(Boolean);
    const chunks: string[] = [];
    let current = '';
    for (const s of sentences) {
      if (!current) {
        current = s;
      } else if (current.length + 1 + s.length <= maxLen) {
        current += ' ' + s;
      } else {
        chunks.push(current);
        current = s;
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
    const sentences = this.splitNaturalSentences(cleanText, 260);
    if (sentences.length === 0) return;

    const voiceId: TeacherVoiceId = opts.voiceId || 'andrew_multi';
    const vieneuVoice = opts.vieneuVoice || 'Adam';
    const token = ++this.playToken;
    const controller = new AbortController();
    this.abortController = controller;
    opts.onSpeakingChange?.(true);

    try {
      const ctx = this.ensureAudioContext();
      // Synthesize each sentence as ONE unified bilingual speaker (VieNeu-TTS local 48kHz -> Edge Neural fallback)
      const fetchPromises = sentences.map((sentence) =>
        this.fetchUnifiedAudio(sentence, voiceId, vieneuVoice, opts.rate, controller.signal)
      );

      for (let i = 0; i < sentences.length; i++) {
        if (token !== this.playToken || controller.signal.aborted) break;
        const fetched = await fetchPromises[i];
        if (token !== this.playToken || controller.signal.aborted) break;

        if (fetched && ctx) {
          try {
            const decoded = await ctx.decodeAudioData(fetched.buf.slice(0));
            if (token !== this.playToken || controller.signal.aborted) break;
            const clientRate = fetched.provider.includes('edge-neural') ? 1.0 : opts.rate;
            await this.playBufferWithLipSync(ctx, decoded, clientRate, token, opts.onMouthLevel);
            continue;
          } catch {
            // Fall through to Web Speech if decoding fails
          }
        }
        await this.playWebSpeechFallback(
          { lang: 'vi', text: sentences[i] },
          opts.rate,
          token,
          opts.onMouthLevel
        );
      }
    } finally {
      if (token === this.playToken) {
        opts.onMouthLevel?.(0);
        opts.onSpeakingChange?.(false);
      }
    }
  }
}
