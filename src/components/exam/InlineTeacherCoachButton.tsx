'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Sparkles, Square, Volume2, X } from 'lucide-react';
import { BilingualVoicePlayer, stripSpeechMarkup } from '@/lib/bilingual-speech';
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
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CoachData | null>(null);
  const [error, setError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [sentenceDraft, setSentenceDraft] = useState('');

  const voiceRef = useRef<BilingualVoicePlayer | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const contextKey =
    props.mode === 'dictation_coach' ? props.targetSentence : props.word;

  useEffect(() => {
    mountedRef.current = true;
    const player = new BilingualVoicePlayer();
    voiceRef.current = player;
    return () => {
      mountedRef.current = false;
      player.dispose();
      abortRef.current?.abort();
    };
  }, []);

  const stopVoice = () => {
    voiceRef.current?.stop();
    setSpeaking(false);
  };

  const speakReply = (markup: string) => {
    if (!markup.trim()) return;
    void voiceRef.current?.speak(markup, {
      persona: 'minh',
      voiceId: teacherSettings.voiceId || 'andrew_multi',
      vieneuVoice: teacherSettings.vieneuVoice || 'Adam',
      rate: teacherSettings.voiceRate,
      onSpeakingChange: (s) => {
        if (mountedRef.current) setSpeaking(s);
      },
    });
  };

  const askTeacher = async (customSentence?: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setOpen(true);
    setLoading(true);
    setError('');
    stopVoice();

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
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
      });
      const json = (await res.json().catch(() => null)) as (CoachData & { error?: string }) | null;
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !json?.mentorReplyVi) {
        setError(json?.error || 'Thầy Huy tạm thời bận, bạn thử lại nhé.');
        return;
      }
      setData(json);
      if (teacherSettings.voiceEnabled) {
        speakReply(json.mentorReplyVi);
      }
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) setError('Không kết nối được với Thầy Huy lúc này.');
    } finally {
      if (mountedRef.current && abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const label =
    props.buttonLabel ||
    (props.mode === 'dictation_coach'
      ? 'Hỏi Thầy Huy nối âm / nghe nhầm'
      : 'Gỡ từ hay quên cùng Thầy Huy');

  return (
    <div
      key={contextKey}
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
            backgroundColor: 'rgba(30, 86, 72, 0.10)',
            borderColor: 'rgba(30, 86, 72, 0.28)',
            color: '#1E5648',
          }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {label}
        </button>
      ) : (
        <div
          className="rounded-2xl border p-3.5 text-left space-y-2.5 text-xs"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'rgba(30, 86, 72, 0.35)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold inline-flex items-center gap-1.5" style={{ color: '#1E5648' }}>
              <Sparkles className="w-3.5 h-3.5" />
              Thầy Huy · Gia sư 1-1
            </span>
            <div className="flex items-center gap-1">
              {data?.mentorReplyVi && (
                <button
                  type="button"
                  onClick={() => (speaking ? stopVoice() : speakReply(data.mentorReplyVi))}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                >
                  {speaking ? (
                    <Square className="w-3 h-3 fill-current" style={{ color: '#DC2626' }} />
                  ) : (
                    <Volume2 className="w-3 h-3" style={{ color: '#1E5648' }} />
                  )}
                  {speaking ? 'Dừng' : 'Nghe'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  stopVoice();
                  setOpen(false);
                }}
                aria-label="Đóng thẻ Thầy Huy"
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading && (
            <div className="flex items-center gap-2 py-2" style={{ color: 'var(--text3)' }}>
              <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: '#1E5648' }} />
              <span>Thầy Huy đang phân tích câu này cho bạn...</span>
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
                    placeholder={`Đặt thử 1 câu với "${props.word}" để Thầy Huy sửa...`}
                    className="flex-1 h-8 px-2.5 rounded-xl border text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={loading || !sentenceDraft.trim()}
                    aria-label="Gửi câu nhờ Thầy Huy sửa"
                    className="h-8 w-8 rounded-xl text-white inline-flex items-center justify-center disabled:opacity-45 cursor-pointer shrink-0"
                    style={{ backgroundColor: '#1E5648' }}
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
