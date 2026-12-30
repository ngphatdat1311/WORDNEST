'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, Loader2, Send, Volume2, X } from 'lucide-react';
import { combineAbortSignals, createTimeoutAbortSignal } from '@/lib/abort-signal';
import { claimAudioChannel, releaseAudioChannel } from '@/lib/audio-coordinator';
import { stripSpeechMarkup } from '@/lib/bilingual-speech';
import { useWordNestStore } from '@/store/useWordNestStore';

type InlineCoachProps =
  | {
      mode: 'dictation_coach';
      targetSentence: string;
      studentTyped?: string;
      viTranslation?: string;
      buttonLabel?: string;
    }
  | {
      mode: 'leech_coach';
      word: string;
      meaning?: string;
      buttonLabel?: string;
    };

interface CoachData {
  provider?: string;
  mentorReplyVi: string;
  phoneticBreakdown?: string[];
  practiceTipVi?: string;
  memoryHookVi?: string;
  collocations?: string[];
  naturalRewrite?: string;
}

export function InlineTeacherCoachButton(props: InlineCoachProps) {
  const contextKey =
    props.mode === 'dictation_coach' ? props.targetSentence : props.word;
  // UX-402: Keyed inner component guarantees 100% atomic state reset when Flashcard/Dictation sentence changes
  return <InlineTeacherCoachInner key={`${props.mode}:${contextKey}`} {...props} />;
}

function InlineTeacherCoachInner(props: InlineCoachProps) {
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CoachData | null>(null);
  const [error, setError] = useState('');
  const [sentenceDraft, setSentenceDraft] = useState('');
  const [speaking, setSpeaking] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  const stopCoachVoice = () => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    try {
      audioRef.current?.pause();
      audioRef.current = null;
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    releaseAudioChannel('tutor_voice');
    if (mountedRef.current) setSpeaking(false);
  };

  const handleSpeakCoach = async () => {
    if (!data?.mentorReplyVi) return;
    if (speaking) {
      stopCoachVoice();
      return;
    }
    stopCoachVoice();
    claimAudioChannel('tutor_voice', stopCoachVoice);
    const cleanText = stripSpeechMarkup(data.mentorReplyVi).slice(0, 320);
    const ttsController = new AbortController();
    ttsAbortRef.current = ttsController;
    setSpeaking(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;
      const res = await fetch('/api/tutor-tts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: cleanText, voiceId: 'hoaimy_vi', rate: 1.02 }),
        signal: ttsController.signal,
      });
      if (res.ok && mountedRef.current && !ttsController.signal.aborted) {
        const blob = await res.blob();
        if (!mountedRef.current || ttsController.signal.aborted) return;
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          if (audioUrlRef.current === url) {
            URL.revokeObjectURL(url);
            audioUrlRef.current = null;
          }
          releaseAudioChannel('tutor_voice');
          if (mountedRef.current) setSpeaking(false);
        };
        audio.onerror = () => {
          if (audioUrlRef.current === url) {
            URL.revokeObjectURL(url);
            audioUrlRef.current = null;
          }
          releaseAudioChannel('tutor_voice');
          if (mountedRef.current) setSpeaking(false);
        };
        await audio.play();
        return;
      }
    } catch {
      if (ttsController.signal.aborted) return;
      // fall back to Vietnamese browser speech
    }
    if (mountedRef.current && !ttsController.signal.aborted) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(cleanText);
          utter.lang = 'vi-VN';
          utter.onend = () => {
            releaseAudioChannel('tutor_voice');
            if (mountedRef.current) setSpeaking(false);
          };
          utter.onerror = () => {
            releaseAudioChannel('tutor_voice');
            if (mountedRef.current) setSpeaking(false);
          };
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          // ignore
        }
      }
      releaseAudioChannel('tutor_voice');
      setSpeaking(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      ttsAbortRef.current?.abort();
      try {
        audioRef.current?.pause();
        audioRef.current = null;
        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
          audioUrlRef.current = null;
        }
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
      releaseAudioChannel('tutor_voice');
    };
  }, []);

  const askTeacher = async (customSentence?: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setOpen(true);
    setLoading(true);
    setError('');

    const reqTimeout = createTimeoutAbortSignal(20_000);
    const reqCombined = combineAbortSignals([controller.signal, reqTimeout.signal]);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const body =
        props.mode === 'dictation_coach'
          ? {
              mode: 'dictation_coach',
              targetSentence: props.targetSentence,
              studentTyped: props.studentTyped || '',
              viTranslation: props.viTranslation || '',
            }
          : {
              mode: 'leech_coach',
              word: props.word,
              meaning: props.meaning || '',
              userSentence: customSentence ?? sentenceDraft.trim(),
            };

      const res = await fetch('/api/tutor-companion', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: reqCombined.signal,
      });
      const json = (await res.json().catch(() => null)) as (CoachData & { error?: string }) | null;
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !json?.mentorReplyVi) {
        setError(json?.error || 'Cô My tạm thời bận, bạn thử lại nhé.');
        return;
      }
      setData(json);
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) setError('Không kết nối được với Cô My lúc này.');
    } finally {
      reqCombined.cleanup();
      reqTimeout.cleanup();
      if (mountedRef.current && abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const label =
    props.buttonLabel ||
    (props.mode === 'dictation_coach'
      ? 'Hỏi Cô My nối âm / nghe nhầm'
      : 'Gỡ từ hay quên cùng Cô My');

  return (
    <div
      className="w-full"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {!open ? (
        <button
          type="button"
          onClick={() => void askTeacher()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold hover:opacity-90 cursor-pointer transition-opacity"
          style={{
            backgroundColor: 'var(--green-soft)',
            borderColor: 'var(--green-border)',
            color: 'var(--teal-text)',
          }}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          {label}
        </button>
      ) : (
        <div
          className="rounded-2xl border p-3.5 text-left space-y-2.5 text-xs"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--green-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold inline-flex items-center gap-1.5" style={{ color: 'var(--teal-text)' }}>
              <GraduationCap className="w-3.5 h-3.5" />
              Cô My · Gia sư 1-1
            </span>
            <div className="flex items-center gap-1">
              {data && !loading && (
                <button
                  type="button"
                  data-testid="inline-coach-speak-btn"
                  onClick={() => void handleSpeakCoach()}
                  aria-label="Nghe Cô My đọc mẹo"
                  title="Nghe Cô My đọc mẹo"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-semibold cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: speaking ? 'var(--accent)' : 'var(--card)',
                    borderColor: speaking ? 'var(--accent)' : 'var(--border)',
                    color: speaking ? '#fff' : 'var(--text2)',
                  }}
                >
                  <Volume2 className="w-3 h-3" />
                  {speaking ? 'Dừng' : 'Nghe'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  stopCoachVoice();
                  setOpen(false);
                }}
                aria-label="Đóng thẻ Cô My"
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading && (
            <div className="flex items-center gap-2 py-2" style={{ color: 'var(--text3)' }}>
              <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--teal-text)' }} />
              <span>Cô My đang phân tích câu này cho bạn...</span>
            </div>
          )}

          {error && (
            <p className="text-xs" style={{ color: 'var(--red-text)' }}>
              {error}
            </p>
          )}

          {data && !loading && (
            <div className="space-y-2">
              <p className="leading-relaxed" style={{ color: 'var(--text)' }}>
                {stripSpeechMarkup(data.mentorReplyVi)}
              </p>

              {data.phoneticBreakdown && data.phoneticBreakdown.length > 0 && (
                <ul className="space-y-1 pl-3 list-disc text-[11px]" style={{ color: 'var(--text2)' }}>
                  {data.phoneticBreakdown.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              )}

              {data.memoryHookVi && (
                <div
                  className="rounded-xl px-2.5 py-1.5 text-[11px]"
                  style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
                >
                  <strong>Mẹo nhớ nhanh:</strong> {data.memoryHookVi}
                </div>
              )}

              {data.collocations && data.collocations.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {data.collocations.map((col, i) => (
                    <span
                      key={i}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                    >
                      {col}
                    </span>
                  ))}
                </div>
              )}

              {data.naturalRewrite && (
                <div
                  className="rounded-xl px-2.5 py-1.5 text-[11px] border"
                  style={{
                    backgroundColor: 'var(--green-soft)',
                    borderColor: 'var(--green-border)',
                    color: 'var(--green-text)',
                  }}
                >
                  <strong>Câu tự nhiên chuẩn bản xứ:</strong> {data.naturalRewrite}
                </div>
              )}

              {data.practiceTipVi && (
                <p className="text-[11px] italic" style={{ color: 'var(--text3)' }}>
                  {data.practiceTipVi}
                </p>
              )}

              {props.mode === 'leech_coach' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (sentenceDraft.trim()) void askTeacher(sentenceDraft.trim());
                  }}
                  className="flex items-center gap-1.5 pt-1"
                >
                  <input
                    type="text"
                    value={sentenceDraft}
                    onChange={(e) => setSentenceDraft(e.target.value)}
                    placeholder={`Đặt thử 1 câu với "${props.word}" để Cô My sửa...`}
                    className="flex-1 h-8 px-2.5 rounded-xl border text-base sm:text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={loading || !sentenceDraft.trim()}
                    aria-label="Gửi câu nhờ Cô My sửa"
                    className="h-8 w-8 rounded-xl text-white inline-flex items-center justify-center disabled:opacity-45 cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
