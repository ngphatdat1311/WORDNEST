'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { claimAudioChannel, releaseAudioChannel } from '@/lib/audio-coordinator';
import { splitSpokenScriptIntoClauses } from '@/lib/tutor-stream-parser';
import { DEFAULT_TUTOR_VOICE_ID, findTutorVoicePreset } from '@/lib/tutor-voices';

interface UseTutorVoiceParams {
  geminiApiKey?: string;
  tutorVoiceId?: string;
  voiceRate?: number;
}

export function useTutorVoice({
  geminiApiKey,
  tutorVoiceId,
  voiceRate,
}: UseTutorVoiceParams) {
  const [voicePlayingMsgId, setVoicePlayingMsgId] = useState<string | null>(null);
  const [voiceLoadingMsgId, setVoiceLoadingMsgId] = useState<string | null>(null);
  const voicePlayingMsgIdRef = useRef<string | null>(null);
  const tutorAudioRef = useRef<HTMLAudioElement | null>(null);
  const tutorAudioUrlRef = useRef<string | null>(null);
  const tutorVoiceAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const voiceQueueRef = useRef<{
    sessionId: number;
    msgId: string | null;
    items: Array<{
      text: string;
      promise?: Promise<{ url: string; provider: string } | null>;
    }>;
    draining: boolean;
  }>({ sessionId: 0, msgId: null, items: [], draining: false });

  const revokeQueuedItems = useCallback(
    (
      items: Array<{
        text: string;
        promise?: Promise<{ url: string; provider: string } | null>;
      }>
    ) => {
      for (const item of items) {
        if (item.promise) {
          void item.promise
            .then((f) => {
              if (f?.url) URL.revokeObjectURL(f.url);
            })
            .catch(() => {});
        }
      }
    },
    []
  );

  useEffect(() => {
    mountedRef.current = true;
    const queue = voiceQueueRef.current;
    return () => {
      mountedRef.current = false;
      queue.sessionId += 1;
      revokeQueuedItems(queue.items);
      queue.items = [];
      queue.draining = false;
      queue.msgId = null;
      tutorVoiceAbortRef.current?.abort();
      try {
        tutorAudioRef.current?.pause();
      } catch {
        // Ignore
      }
      if (tutorAudioUrlRef.current) {
        URL.revokeObjectURL(tutorAudioUrlRef.current);
        tutorAudioUrlRef.current = null;
      }
      releaseAudioChannel('tutor_voice');
    };
  }, [revokeQueuedItems]);

  const activePlaybackSettleRef = useRef<(() => void) | null>(null);

  const stopTutorVoice = useCallback(() => {
    const q = voiceQueueRef.current;
    q.sessionId += 1;
    revokeQueuedItems(q.items);
    q.items = [];
    q.draining = false;
    q.msgId = null;
    tutorVoiceAbortRef.current?.abort();
    tutorVoiceAbortRef.current = null;
    try {
      tutorAudioRef.current?.pause();
    } catch {
      // ignore
    }
    if (activePlaybackSettleRef.current) {
      const settle = activePlaybackSettleRef.current;
      activePlaybackSettleRef.current = null;
      settle();
    }
    tutorAudioRef.current = null;
    if (tutorAudioUrlRef.current) {
      URL.revokeObjectURL(tutorAudioUrlRef.current);
      tutorAudioUrlRef.current = null;
    }
    voicePlayingMsgIdRef.current = null;
    setVoiceLoadingMsgId(null);
    setVoicePlayingMsgId(null);
    releaseAudioChannel('tutor_voice');
  }, [revokeQueuedItems]);

  const fetchVoiceClauseBlobUrl = useCallback(
    async (
      text: string,
      signal: AbortSignal,
      turnId?: string
    ): Promise<{ url: string; provider: string } | null> => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '').trim();
        if (cleanKey) headers['x-gemini-key'] = cleanKey;
        const res = await fetch('/api/tutor-tts', {
          method: 'POST',
          headers,
          signal,
          body: JSON.stringify({
            text,
            voiceId: tutorVoiceId || DEFAULT_TUTOR_VOICE_ID,
            rate: voiceRate || 1.0,
            ...(turnId ? { turnId } : {}),
          }),
        });
        if (!res.ok || signal.aborted) return null;
        const provider = res.headers.get('X-WordNest-TTS-Provider') || '';
        const blob = await res.blob();
        if (signal.aborted) return null;
        return { url: URL.createObjectURL(blob), provider };
      } catch {
        return null;
      }
    },
    [geminiApiKey, tutorVoiceId, voiceRate]
  );

  const drainTutorVoiceQueue = useCallback(
    async (sessionId: number, msgId: string) => {
      const q = voiceQueueRef.current;
      if (q.draining) return;
      q.draining = true;
      try {
        while (mountedRef.current && q.sessionId === sessionId && q.items.length > 0) {
          const item = q.items.shift()!;
          const ctrl = tutorVoiceAbortRef.current || new AbortController();
          tutorVoiceAbortRef.current = ctrl;
          // Start current item if not yet prefetched, and prefetch at most 1 lookahead clause
          const currentPromise = item.promise || fetchVoiceClauseBlobUrl(item.text, ctrl.signal, msgId);
          if (q.items[0] && !q.items[0].promise) {
            q.items[0].promise = fetchVoiceClauseBlobUrl(q.items[0].text, ctrl.signal, msgId);
          }

          if (voicePlayingMsgIdRef.current !== msgId) {
            setVoiceLoadingMsgId(msgId);
          }
          const fetched = await currentPromise;
          if (!mountedRef.current || q.sessionId !== sessionId) {
            if (fetched?.url) URL.revokeObjectURL(fetched.url);
            return;
          }
          if (!fetched?.url) continue;
          const { url, provider } = fetched;

          // Ensure lookahead starts while current clause is actively playing
          if (q.items[0] && !q.items[0].promise) {
            q.items[0].promise = fetchVoiceClauseBlobUrl(q.items[0].text, ctrl.signal, msgId);
          }

          tutorAudioUrlRef.current = url;
          const audio = new Audio(url);
          audio.setAttribute('playsinline', 'true');
          if (provider === 'gemini-tts') {
            audio.playbackRate = Math.max(0.85, Math.min(1.25, voiceRate || 1.0));
          }
          tutorAudioRef.current = audio;
          let settlePlayback: (() => void) | null = null;
          let playbackSettled = false;
          const finishPlayback = () => {
            if (playbackSettled) return;
            playbackSettled = true;
            settlePlayback?.();
          };
          claimAudioChannel('tutor_voice', () => {
            try {
              audio.pause();
            } catch {
              // ignore
            }
            if (q.sessionId === sessionId) {
              revokeQueuedItems(q.items);
              q.items = [];
            }
            finishPlayback();
          });
          setVoiceLoadingMsgId(null);
          voicePlayingMsgIdRef.current = msgId;
          setVoicePlayingMsgId(msgId);

          await new Promise<void>((resolve) => {
            settlePlayback = () => {
              if (activePlaybackSettleRef.current === finishPlayback) {
                activePlaybackSettleRef.current = null;
              }
              resolve();
            };
            activePlaybackSettleRef.current = finishPlayback;
            if (playbackSettled) {
              activePlaybackSettleRef.current = null;
              resolve();
              return;
            }
            audio.onended = () => finishPlayback();
            audio.onerror = () => finishPlayback();
            audio.play().catch(() => finishPlayback());
          });

          if (tutorAudioUrlRef.current === url) {
            URL.revokeObjectURL(url);
            tutorAudioUrlRef.current = null;
          } else {
            URL.revokeObjectURL(url);
          }
          if (tutorAudioRef.current === audio) {
            tutorAudioRef.current = null;
          }
        }
      } finally {
        if (q.sessionId === sessionId) {
          q.draining = false;
          if (q.items.length === 0 && mountedRef.current) {
            voicePlayingMsgIdRef.current = null;
            setVoiceLoadingMsgId(null);
            setVoicePlayingMsgId(null);
          }
        }
      }
    },
    [fetchVoiceClauseBlobUrl, revokeQueuedItems, voiceRate]
  );

  const enqueueTutorVoiceClause = useCallback(
    (msgId: string, clauseText: string) => {
      const clean = String(clauseText || '').trim();
      if (!clean) return;
      const q = voiceQueueRef.current;
      if (q.msgId !== msgId) {
        stopTutorVoice();
        const ctrl = new AbortController();
        tutorVoiceAbortRef.current = ctrl;
        q.msgId = msgId;
      }
      const ctrl = tutorVoiceAbortRef.current || new AbortController();
      tutorVoiceAbortRef.current = ctrl;
      const sessionId = q.sessionId;
      // Only immediately start fetching if queue is empty or 1 lookahead slot is free (prevents Edge TTS burst 429!)
      const shouldStartNow = !q.draining || q.items.length === 0;
      q.items.push({
        text: clean,
        promise: shouldStartNow ? fetchVoiceClauseBlobUrl(clean, ctrl.signal, msgId) : undefined,
      });
      void drainTutorVoiceQueue(sessionId, msgId);
    },
    [stopTutorVoice, fetchVoiceClauseBlobUrl, drainTutorVoiceQueue]
  );

  const playTutorVoice = useCallback(
    async (msgId: string, script: string) => {
      const clean = String(script || '').trim();
      if (!clean) return;
      if (voicePlayingMsgId === msgId || voiceLoadingMsgId === msgId) {
        stopTutorVoice();
        return;
      }
      const activePreset = findTutorVoicePreset(tutorVoiceId || DEFAULT_TUTOR_VOICE_ID);
      const clauses = splitSpokenScriptIntoClauses(clean);
      if (activePreset.provider === 'gemini') {
        if (clauses.length <= 1) {
          enqueueTutorVoiceClause(msgId, clean);
        } else {
          // 2-chunk pipeline matches streaming order (Sentence 1 fast + rest merged) -> instant cache HIT!
          enqueueTutorVoiceClause(msgId, clauses[0]);
          const rest = clauses.slice(1).join(' ').replace(/\s+/g, ' ').trim();
          if (rest) enqueueTutorVoiceClause(msgId, rest);
        }
        return;
      }
      for (const clause of clauses) {
        enqueueTutorVoiceClause(msgId, clause);
      }
    },
    [
      voicePlayingMsgId,
      voiceLoadingMsgId,
      stopTutorVoice,
      enqueueTutorVoiceClause,
      tutorVoiceId,
    ]
  );

  return {
    voicePlayingMsgId,
    voiceLoadingMsgId,
    stopTutorVoice,
    enqueueTutorVoiceClause,
    playTutorVoice,
  };
}
