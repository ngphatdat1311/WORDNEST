'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { LookupResult } from '@/types/wordnest';
import { playAudioUrlOrSpeak } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';

// In-memory client LRU cache (250 words) -> 0ms instant re-lookup across tabs & passages
const CLIENT_LOOKUP_CACHE_MAX = 250;
const clientLookupCache = new Map<string, LookupResult>();

function getClientLookupCache(key: string): LookupResult | undefined {
  const hit = clientLookupCache.get(key);
  if (!hit) return undefined;
  clientLookupCache.delete(key);
  clientLookupCache.set(key, hit);
  return hit;
}

function setClientLookupCache(key: string, value: LookupResult): void {
  clientLookupCache.delete(key);
  if (clientLookupCache.size >= CLIENT_LOOKUP_CACHE_MAX) {
    const oldest = clientLookupCache.keys().next().value;
    if (oldest !== undefined) clientLookupCache.delete(oldest);
  }
  clientLookupCache.set(key, value);
}

interface CoachFeedback {
  provider: 'gemini' | 'local';
  isCorrect?: boolean;
  score?: number;
  feedbackVi: string;
  naturalRewrite?: string;
  collocations?: string[];
  memoryTipVi?: string;
}

interface WordLookupPopoverProps {
  word: string | null;
  contextSentence?: string;
  sourceVideoId?: string;
  onClose: () => void;
}

export function WordLookupPopover({
  word,
  contextSentence,
  sourceVideoId,
  onClose,
}: WordLookupPopoverProps) {
  const [fetchedFor, setFetchedFor] = useState<string>('');
  const [data, setData] = useState<LookupResult | null>(null);
  const [customMeaning, setCustomMeaning] = useState('');
  const [error, setError] = useState('');
  const [coachState, setCoachState] = useState<{
    key: string;
    open: boolean;
    sentence: string;
    loading: boolean;
    result: CoachFeedback | null;
  }>({ key: '', open: false, sentence: '', loading: false, result: null });

  const coachAbortRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      coachAbortRef.current?.abort();
      coachAbortRef.current = null;
    };
  }, []);

  const words = useWordNestStore((s) => s.words);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const addWord = useWordNestStore((s) => s.addWord);
  const showToast = useWordNestStore((s) => s.showToast);

  const cleanWord = (word || '').replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');
  const cacheKey = cleanWord.toLowerCase();
  const coachKey = cleanWord ? `${cleanWord}::${contextSentence || ''}` : '';
  const savedMatch = cleanWord
    ? words.find((w) => w.word.toLowerCase() === cacheKey)
    : undefined;
  const alreadySaved = Boolean(savedMatch);
  const cachedHit = cleanWord ? getClientLookupCache(cacheKey) : undefined;
  const instantLocalData: LookupResult | null =
    cachedHit ||
    (savedMatch
      ? {
          word: savedMatch.word,
          phonetic: savedMatch.phonetic || '',
          meaning: savedMatch.meaning || '',
          altMeanings: [],
          type: savedMatch.type || 'other',
          examples: savedMatch.example ? [savedMatch.example] : [],
          level: savedMatch.level || 'medium',
        }
      : null);
  const activeData = fetchedFor === cleanWord ? data : instantLocalData;
  const loading = Boolean(cleanWord) && fetchedFor !== cleanWord && !instantLocalData;
  const [customMeaningFor, setCustomMeaningFor] = useState<string>('');
  const displayMeaning =
    customMeaningFor === cleanWord ? customMeaning : activeData?.meaning || '';

  // Scope AI Coach state to current word + context sentence (zero stale carry-over & zero setState-in-effect)
  const isSameCoachScope = Boolean(coachKey) && coachState.key === coachKey;
  const showCoach = isSameCoachScope && coachState.open;
  const practiceSentence = isSameCoachScope ? coachState.sentence : '';
  const coachLoading = isSameCoachScope && coachState.loading;
  const coachResult = isSameCoachScope ? coachState.result : null;

  const handleClose = useCallback(() => {
    coachAbortRef.current?.abort();
    coachAbortRef.current = null;
    setCoachState({ key: '', open: false, sentence: '', loading: false, result: null });
    setFetchedFor('');
    setData(null);
    setCustomMeaning('');
    setCustomMeaningFor('');
    setError('');
    onClose();
  }, [onClose]);

  // Abort any in-flight AI Coach request when target scope changes
  useEffect(() => {
    return () => {
      coachAbortRef.current?.abort();
      coachAbortRef.current = null;
    };
  }, [coachKey]);

  // Escape key closes popover
  useEffect(() => {
    if (!word || !cleanWord) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [word, cleanWord, handleClose]);

  useEffect(() => {
    if (!cleanWord) return;
    const hit = getClientLookupCache(cleanWord.toLowerCase());
    if (hit) {
      return;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 8_000);

    fetch(`/api/lookup?word=${encodeURIComponent(cleanWord)}`, {
      signal: controller.signal,
    })
      .then(async (r) => {
        const res = await r.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!r.ok || !res || res.error) {
          setData(null);
          setCustomMeaning('');
          setError(res?.error || 'Không tra được từ lúc này.');
        } else {
          setClientLookupCache(cleanWord.toLowerCase(), res);
          setError('');
          setData(res);
          setCustomMeaning(res.meaning || '');
        }
        setFetchedFor(cleanWord);
      })
      .catch((err) => {
        if (!timedOut && (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError'))) {
          return;
        }
        setData(null);
        setCustomMeaning('');
        setError(
          timedOut
            ? 'Tra từ quá thời gian phản hồi (8 giây). Hãy thử lại.'
            : 'Không tra được từ lúc này.'
        );
        setFetchedFor(cleanWord);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [cleanWord]);

  useDialogA11y(Boolean(word && cleanWord), dialogRef);

  if (!word || !cleanWord) return null;

  const handleSave = () => {
    const meaning = displayMeaning.trim() || activeData?.meaning || '';
    if (!meaning) {
      showToast('Hãy nhập nghĩa tiếng Việt trước khi lưu', 'error');
      return;
    }
    const res = addWord({
      word: cleanWord,
      phonetic: activeData?.phonetic || '',
      meaning,
      example:
        (coachResult?.naturalRewrite || practiceSentence.trim()) ||
        contextSentence ||
        activeData?.examples?.[0] ||
        '',
      type: activeData?.type || 'other',
      category: sourceVideoId ? 'YouTube' : 'Tra nhanh',
      level: activeData?.level || 'medium',
      sourceVideoId,
    });
    if (res.ok) {
      showToast(`Đã lưu "${cleanWord}" vào WordNest!`, 'success');
      handleClose();
    } else if (res.error) {
      showToast(res.error, 'error');
    }
  };

  const handleRunCoach = async (mode: 'explain' | 'check-sentence') => {
    if (mode === 'check-sentence' && !practiceSentence.trim()) {
      showToast('Hãy viết 1 câu tiếng Anh chứa từ này để kiểm tra!', 'default');
      return;
    }
    coachAbortRef.current?.abort();
    const controller = new AbortController();
    coachAbortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15_000);

    const targetWord = cleanWord;
    const targetKey = coachKey;
    setCoachState((prev) => ({
      key: targetKey,
      open: true,
      sentence: prev.key === targetKey ? prev.sentence : '',
      loading: true,
      result: prev.key === targetKey ? prev.result : null,
    }));
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanGeminiKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanGeminiKey) {
        headers['x-gemini-key'] = cleanGeminiKey;
      }
      const res = await fetch('/api/ai-coach', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          mode,
          word: targetWord,
          meaning: displayMeaning || activeData?.meaning || '',
          contextSentence,
          userSentence: practiceSentence.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!res.ok || !json) {
        showToast(json?.error || 'Không gọi được AI Coach lúc này', 'error');
      } else {
        setCoachState((prev) =>
          prev.key === targetKey ? { ...prev, result: json } : prev
        );
      }
    } catch (err) {
      if (!timedOut && (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError'))) {
        return;
      }
      showToast(
        timedOut ? 'AI Coach phản hồi quá lâu (15 giây), hãy thử lại.' : 'Lỗi kết nối AI Coach',
        'error'
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (mountedRef.current && coachAbortRef.current === controller) {
        coachAbortRef.current = null;
        setCoachState((prev) =>
          prev.key === targetKey ? { ...prev, loading: false } : prev
        );
      }
    }
  };

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Tra từ ${cleanWord}`}
      onClick={handleClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-safe shadow-2xl border transition-all"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="font-serif-display text-2xl font-semibold" style={{ color: 'var(--text)' }}>
                {cleanWord}
              </h3>
              <button
                type="button"
                onClick={() =>
                  playAudioUrlOrSpeak(
                    cleanWord,
                    !loading ? activeData?.audioUrl : undefined
                  )
                }
                className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-full flex items-center justify-center border transition-colors hover:opacity-80 cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
                aria-label="Nghe phát âm"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            {!loading && (activeData?.phonetic || activeData?.cefr) && (
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                {activeData?.phonetic && (
                  <p className="text-sm italic" style={{ color: 'var(--text3)' }}>
                    {activeData.phonetic}
                    {activeData.type && activeData.type !== 'other' ? ` · ${activeData.type}` : ''}
                  </p>
                )}
                {activeData?.cefr && (
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border2)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    CEFR {activeData.cefr}
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center transition-colors hover:opacity-80 cursor-pointer shrink-0"
            style={{ color: 'var(--text3)' }}
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2" style={{ color: 'var(--text3)' }}>
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
            <span className="text-sm">Đang tra từ điển...</span>
          </div>
        ) : (
          <div className="space-y-3.5">
            {error && (
              <p className="text-sm" style={{ color: 'var(--red-text)' }}>
                {error}
              </p>
            )}

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text3)' }}>
                Nghĩa tiếng Việt
              </label>
              <input
                type="text"
                value={displayMeaning}
                onChange={(e) => {
                  setCustomMeaningFor(cleanWord);
                  setCustomMeaning(e.target.value);
                }}
                placeholder="Nhập nghĩa tiếng Việt..."
                className="w-full rounded-xl px-3.5 py-2.5 text-sm border outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              {activeData?.altMeanings && activeData.altMeanings.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {activeData.altMeanings.map((alt) => (
                    <button
                      key={alt}
                      type="button"
                      onClick={() => {
                        setCustomMeaningFor(cleanWord);
                        setCustomMeaning(alt);
                      }}
                      className="text-xs px-2.5 py-1 rounded-full border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: 'var(--bg2)',
                        borderColor: 'var(--border)',
                        color: 'var(--text2)',
                      }}
                    >
                      {alt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {(contextSentence || activeData?.examples?.[0]) && (
              <div
                className="rounded-xl p-3 text-xs leading-relaxed border"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <span className="font-semibold block mb-0.5" style={{ color: 'var(--text3)' }}>
                  Ngữ cảnh lưu kèm:
                </span>
                <span className="italic">&ldquo;{contextSentence || activeData?.examples?.[0]}&rdquo;</span>
              </div>
            )}

            {/* Collapsible AI Coach & Active Sentence Practice — Scoped to Cô My's Tutor Zone */}
            <div
              data-zone="tutor"
              className="rounded-xl border overflow-hidden"
              style={{ borderColor: 'var(--zone-border)', backgroundColor: 'var(--zone-tint)' }}
            >
              <button
                type="button"
                aria-expanded={showCoach}
                onClick={() => {
                  const next = !showCoach;
                  setCoachState((prev) => ({
                    key: coachKey,
                    open: next,
                    sentence: prev.key === coachKey ? prev.sentence : '',
                    loading: prev.key === coachKey ? prev.loading : false,
                    result: prev.key === coachKey ? prev.result : null,
                  }));
                  if (next && !coachResult) {
                    void handleRunCoach('explain');
                  }
                }}
                className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
                style={{ color: 'var(--accent-text)' }}
              >
                <span className="inline-flex items-center gap-1.5 text-left">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  Đặt câu thực hành &amp; Giải thích ngữ cảnh (AI Coach)
                </span>
                {showCoach ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>

              {showCoach && (
                <div
                  className="px-3 pb-3 space-y-2.5 border-t pt-2.5"
                  style={{ borderColor: 'var(--zone-border)' }}
                >
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={practiceSentence}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCoachState((prev) => ({
                          key: coachKey,
                          open: true,
                          sentence: val,
                          loading: prev.key === coachKey ? prev.loading : false,
                          result: prev.key === coachKey ? prev.result : null,
                        }));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleRunCoach('check-sentence');
                        }
                      }}
                      placeholder={`Thử đặt 1 câu tiếng Anh với "${cleanWord}"...`}
                      className="flex-1 min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs border outline-none"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--zone-border)',
                        color: 'var(--text)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={coachLoading}
                      onClick={() => void handleRunCoach('check-sentence')}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 hover:opacity-90 transition-opacity"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {coachLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      Chấm
                    </button>
                  </div>

                  {coachResult && (
                    <div
                      className="rounded-lg p-2.5 text-xs space-y-1.5 border"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor:
                          coachResult.isCorrect === true
                            ? 'var(--green-border)'
                            : coachResult.isCorrect === false
                              ? 'var(--red-border)'
                              : 'var(--zone-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                          {coachResult.provider === 'gemini' ? '✨ Gemini AI Coach' : '💡 Trợ lý kiểm tra nhanh'}
                        </span>
                        {typeof coachResult.score === 'number' && (
                          <span
                            className="font-bold tabular-nums px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor:
                                coachResult.score >= 80 ? 'var(--green-soft)' : 'var(--amber-soft)',
                              color: coachResult.score >= 80 ? 'var(--green-text)' : 'var(--amber-text)',
                            }}
                          >
                            {coachResult.score}/100
                          </span>
                        )}
                      </div>
                      <p className="leading-relaxed" style={{ color: 'var(--text2)' }}>
                        {coachResult.feedbackVi}
                      </p>
                      {coachResult.naturalRewrite && (
                        <p className="italic" style={{ color: 'var(--green-text)' }}>
                          Gợi ý tự nhiên hơn: &ldquo;{coachResult.naturalRewrite}&rdquo;
                        </p>
                      )}
                      {coachResult.collocations && coachResult.collocations.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {coachResult.collocations.map((col) => (
                            <span
                              key={col}
                              className="text-[11px] px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      )}
                      {coachResult.memoryTipVi && (
                        <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                          {coachResult.memoryTipVi}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-1 flex gap-2">
              {alreadySaved ? (
                <div
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-medium flex items-center justify-center gap-2 border"
                  style={{
                    backgroundColor: 'var(--green-soft)',
                    borderColor: 'var(--green-border)',
                    color: 'var(--green-text)',
                  }}
                >
                  <BookmarkCheck className="w-4 h-4" />
                  Đã có trong kho WordNest
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSave}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <BookmarkPlus className="w-4 h-4" />
                  Lưu vào WordNest (SRS)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
