'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { combineAbortSignals, createTimeoutAbortSignal } from '@/lib/abort-signal';
import { stripSpeechMarkup } from '@/lib/bilingual-speech';
import { buildOfflineTeachingActions } from '@/lib/exam-catalog';
import { buildLearnerMistakeFingerprint } from '@/lib/exam-tutor/mistake-fingerprint';
import { extractQuestionWindowFromLatex } from '@/lib/latex-exam';
import { DEFAULT_TUTOR_VOICE_ID, findTutorVoicePreset } from '@/lib/tutor-voices';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  AvatarEmotion,
  ExamPaper,
  ExamQuestion,
  StudentActivitySnapshot,
  TeacherSettings,
  TeachingAction,
  TutorChatMessage,
} from '@/types/exam';
import type { PdfExamViewerHandle, PdfExtractedInfo } from '../PdfExamViewer';
import {
  DEFAULT_STARTER_CHIPS,
  formatClock,
  formatTutorFallbackNotice,
  type TutorFallbackNotice,
} from './studio-helpers';
import type { ListeningPlaybackState, PreloadedTranscriptSegment } from './useExamPaperResources';

export interface RequestTeacherTurnParams {
  trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
  question: ExamQuestion;
  userAnswer?: string;
  studentMessage?: string;
  replaceAnnotations?: boolean;
  recordInChat?: boolean;
  hasReadStaticExplanation?: boolean;
  forceRefresh?: boolean;
}

interface CachedTutorTurnEntry {
  actions: TeachingAction[];
  display: string;
  voiceScript: string;
  replyChips: string[];
  provider?: string;
  fallbackReason?: string;
}

const CLIENT_TURN_CACHE_MAX_ENTRIES = 40;

const PERSONAL_DB_INTENT_RE =
  /kho từ|từ đã lưu|từ vựng của|thư mục|folder|tiến độ|streak|chuỗi ngày|mục tiêu ngày|lịch sử thi|lỗi hay sai|điểm yếu của|hồ sơ của|tôi đã học|mình đã học|em đã học/i;

interface UseExamTutorTurnParams {
  exam: ExamPaper;
  geminiApiKey?: string;
  teacherSettings: TeacherSettings;
  learnerProfile: {
    level: string;
    weakSkills: string[];
    leechWords: string[];
    recentMistakeCount: number;
  };
  activePdfPage: number;
  ocrPagesText: Record<number, string>;
  pdfInfo: PdfExtractedInfo | null;
  latexSource: string;
  paperMode: 'word' | 'pdf';
  pdfViewerRef: React.RefObject<PdfExamViewerHandle | null>;
  preloadedTranscriptRef: React.RefObject<string>;
  preloadedSegmentsRef: React.RefObject<PreloadedTranscriptSegment[]>;
  listeningStateRef: React.RefObject<ListeningPlaybackState | null>;
  chatMessagesRef: React.RefObject<TutorChatMessage[]>;
  buildStudentWorkspaceSnapshot: (question: ExamQuestion, pageNum: number) => StudentActivitySnapshot;
  applyTeachingActions: (
    actions: TeachingAction[],
    opts: { replaceAnnotations?: boolean; question?: ExamQuestion }
  ) => void;
  appendTeacherMessage: (msg: TutorChatMessage) => void;
  setChatMessages: React.Dispatch<React.SetStateAction<TutorChatMessage[]>>;
  setThinking: React.Dispatch<React.SetStateAction<boolean>>;
  setAvatarEmotion: React.Dispatch<React.SetStateAction<AvatarEmotion>>;
  enqueueTutorVoiceClause: (msgId: string, clauseText: string) => void;
  playTutorVoice: (msgId: string, script: string) => Promise<void>;
  showToast: (msg: string, variant?: 'default' | 'success' | 'error') => void;
}

export function useExamTutorTurn({
  exam,
  geminiApiKey,
  teacherSettings,
  learnerProfile,
  activePdfPage,
  ocrPagesText,
  pdfInfo,
  latexSource,
  paperMode,
  pdfViewerRef,
  preloadedTranscriptRef,
  preloadedSegmentsRef,
  listeningStateRef,
  chatMessagesRef,
  buildStudentWorkspaceSnapshot,
  applyTeachingActions,
  appendTeacherMessage,
  setChatMessages,
  setThinking,
  setAvatarEmotion,
  enqueueTutorVoiceClause,
  playTutorVoice,
  showToast,
}: UseExamTutorTurnParams) {
  const tutorAbortRef = useRef<AbortController | null>(null);
  const lastTurnParamsRef = useRef<RequestTeacherTurnParams | null>(null);
  const sessionTurnCacheRef = useRef<Map<string, CachedTutorTurnEntry>>(new Map());
  const lastTimingMetaRef = useRef<Record<string, unknown> | null>(null);
  const mountedRef = useRef(true);
  const [fallbackNotice, setFallbackNotice] = useState<TutorFallbackNotice | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const cache = sessionTurnCacheRef.current;
    return () => {
      mountedRef.current = false;
      tutorAbortRef.current?.abort();
      cache.clear();
    };
  }, []);

  useEffect(() => {
    sessionTurnCacheRef.current.clear();
  }, [exam.id]);

  const dismissFallbackNotice = useCallback(() => {
    setFallbackNotice(null);
  }, []);

  const abortTutorTurn = useCallback(() => {
    tutorAbortRef.current?.abort();
    tutorAbortRef.current = null;
  }, []);

  const requestTeacherTurn = useCallback(
    async (params: RequestTeacherTurnParams) => {
      lastTurnParamsRef.current = params;
      const useInstant =
        teacherSettings.backendMode === 'offline' ||
        (!exam.isCustomPdf &&
          teacherSettings.speedProfile === 'fast' &&
          (params.trigger === 'proactive_enter' || params.trigger === 'proactive_stuck'));

      if (useInstant) {
        if (teacherSettings.backendMode === 'offline') {
          setFallbackNotice({
            reason: 'manual-offline-mode',
            message:
              'Bạn đang bật chế độ Trợ giảng Offline trong Cài đặt Cô My — mở Cài đặt để chuyển về Tự động (Gemini AI) bất cứ lúc nào.',
            tone: 'info',
          });
        }
        const instant = buildOfflineTeachingActions({
          question: params.question,
          pedagogy: teacherSettings.pedagogy,
          trigger: params.trigger,
          userAnswer: params.userAnswer,
          studentMessage: params.studentMessage,
          personaId: 'minh',
          examMeta: {
            title: exam.title,
            track: exam.track,
            skill: exam.skill,
            durationMin: exam.durationMin,
            totalQuestions: exam.questions.length,
          },
        });
        if (instant.actions.length === 0) return;

        applyTeachingActions(instant.actions, {
          replaceAnnotations: params.replaceAnnotations,
          question: params.question,
        });
        const display = stripSpeechMarkup(instant.summaryText);
        if (params.recordInChat && display) {
          appendTeacherMessage({
            id: `t_${Date.now()}`,
            role: 'teacher',
            text: display,
            replyChips: instant.replyChips,
            provider: 'instant-coach',
            latencyMs: 1,
            proactive: params.trigger.startsWith('proactive'),
            createdAt: new Date().toISOString(),
          });
        }
        return;
      }

      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      setThinking(true);
      setAvatarEmotion('thinking');

      let activeStreamMsgId: string | null = null;
      let activeStreamedText = '';
      let cleanupTutorSignal: (() => void) | null = null;

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
        if (cleanKey) headers['x-gemini-key'] = cleanKey;

        const currentPageNum = pdfViewerRef.current?.getCurrentPage() || activePdfPage || 1;
        const latexPlainText = latexSource
          ? extractQuestionWindowFromLatex(latexSource, params.question.number, 6500)
          : '';

        let transcriptExcerpt = '';
        const segs = preloadedSegmentsRef.current || [];
        if (segs.length > 0) {
          const blocks: string[] = [];
          const lState = listeningStateRef.current;
          if (lState && lState.currentSec > 0) {
            const maxSegEnd = segs[segs.length - 1]?.endSec || 2700;
            const totalDur = lState.durationSec > 10 ? lState.durationSec : maxSegEnd;
            const scaledSec =
              totalDur > 0 && Math.abs(totalDur - maxSegEnd) > 30
                ? Math.round((lState.currentSec / totalDur) * maxSegEnd)
                : Math.round(lState.currentSec);
            const timeSeg =
              segs.find((s) => scaledSec >= s.startSec && scaledSec <= s.endSec) ||
              segs.reduce((best, s) =>
                Math.abs((s.startSec + s.endSec) / 2 - scaledSec) <
                Math.abs((best.startSec + best.endSec) / 2 - scaledSec)
                  ? s
                  : best
              );
            if (timeSeg) {
              const qLabel =
                timeSeg.qStart === timeSeg.qEnd
                  ? `Câu ${timeSeg.qStart}`
                  : `Câu ${timeSeg.qStart}–${timeSeg.qEnd}`;
              blocks.push(
                `[AUDIO ĐANG PHÁT TẠI ${formatClock(lState.currentSec)} · Part ${timeSeg.part} · ${qLabel}]:\n${timeSeg.text}`
              );
            }
          }
          const qSeg = segs.find(
            (s) => params.question.number >= s.qStart && params.question.number <= s.qEnd
          );
          if (qSeg && !blocks.some((b) => b.includes(qSeg.text.slice(0, 40)))) {
            const qLabel =
              qSeg.qStart === qSeg.qEnd ? `Câu ${qSeg.qStart}` : `Câu ${qSeg.qStart}–${qSeg.qEnd}`;
            blocks.push(`[TRANSCRIPT NẠP SẴN · Part ${qSeg.part} · ${qLabel}]:\n${qSeg.text}`);
          }
          transcriptExcerpt = blocks.join('\n\n');
        } else if (preloadedTranscriptRef.current) {
          const fullTr = preloadedTranscriptRef.current;
          const qRe = new RegExp(`(?:^|\\s)(?:Question\\s*)?${params.question.number}[.)\\s]`, 'i');
          const hitIdx = fullTr.search(qRe);
          transcriptExcerpt =
            hitIdx >= 0
              ? `[TRÍCH ĐOẠN TRANSCRIPT CÂU ${params.question.number}]:\n${fullTr.slice(
                  Math.max(0, hitIdx - 120),
                  hitIdx + 1600
                )}`
              : `[TRÍCH ĐOẠN TRANSCRIPT]:\n${fullTr.slice(0, 1800)}`;
        }

        const paperContext =
          ocrPagesText[currentPageNum] || pdfInfo?.pagesText?.[currentPageNum] || latexPlainText || '';
        const pageText = [transcriptExcerpt, paperContext].filter(Boolean).join('\n\n').slice(0, 7800);
        const shouldCaptureScan = Boolean(
          paperMode === 'pdf' && (exam.isCustomPdf || pdfInfo?.isScanned) && pageText.length < 45
        );
        const pageImageBase64 = shouldCaptureScan
          ? pdfViewerRef.current?.capturePageImage(currentPageNum) || undefined
          : undefined;
        const studentWorkspace = buildStudentWorkspaceSnapshot(params.question, currentPageNum);

        const storeSnap = useWordNestStore.getState();
        const mistakeFingerprint = buildLearnerMistakeFingerprint({
          examMistakes: storeSnap.examMistakes,
          examHistory: storeSnap.examHistory,
          level: learnerProfile?.level,
          currentQuestion: {
            partLabel: params.question.partLabel,
            trapNoteVi: params.question.trapNoteVi,
            theoryTitle: params.question.theoryTitle,
            skillTags: params.question.skillTags,
          },
        });
        const needsPersonalDbSnapshot = Boolean(
          params.studentMessage && PERSONAL_DB_INTENT_RE.test(params.studentMessage)
        );
        const learnerDbSnapshot = needsPersonalDbSnapshot
          ? {
              words: storeSnap.words.slice(0, 400).map((w) => ({
                word: w.word,
                meaning: w.meaning,
                type: w.type,
                mastery: w.mastery,
                category: w.category,
                folderIds: w.folderIds,
              })),
              folders: storeSnap.folders.slice(0, 40).map((f) => ({ id: f.id, name: f.name })),
              savedExamIds: storeSnap.savedExamIds.slice(0, 60),
              examHistory: storeSnap.examHistory.slice(0, 15).map((h) => ({
                examTitle: h.examTitle,
                scoreLabel: h.scoreLabel,
                completedAt: h.completedAt,
              })),
              examMistakes: storeSnap.examMistakes.slice(0, 15).map((m) => ({
                examTitle: m.examTitle,
                questionNumber: m.questionNumber,
                explanationVi: m.explanationVi,
                skillTags: m.skillTags,
              })),
              streakCount: storeSnap.streak.count,
              dailyGoal: storeSnap.dailyGoal,
            }
          : undefined;

        const shouldAutoSpeak = Boolean(
          teacherSettings.voiceEnabled &&
            (!teacherSettings.aoedeSaveMode || exam.skill === 'listening')
        );
        const priorTeacherTurnsForQuestion = (chatMessagesRef.current || []).filter(
          (m) =>
            m.role === 'teacher' &&
            m.questionId === params.question.id &&
            String(m.text || '').trim().length > 25 &&
            !/^Chọn câu cần hỏi hoặc bôi đen đoạn trên đề/i.test(String(m.text || '').trim())
        ).length;
        const normalizeMsg = (params.studentMessage || '')
          .trim()
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .slice(0, 200);
        const turnCacheKey = `${exam.id}::${params.question.id}::${params.trigger}::${params.userAnswer || 'none'}::${teacherSettings.pedagogy}::${teacherSettings.speedProfile}::${shouldAutoSpeak ? 'v1' : 'v0'}::${normalizeMsg}`;
        const eligibleForSessionCache =
          priorTeacherTurnsForQuestion === 0 && !exam.isCustomPdf && !pageImageBase64;

        if (params.forceRefresh) {
          sessionTurnCacheRef.current.delete(turnCacheKey);
        } else if (eligibleForSessionCache) {
          const cached = sessionTurnCacheRef.current.get(turnCacheKey);
          if (cached) {
            // Refresh LRU recency order and render immediately (0ms, 0 network, 0 quota)
            sessionTurnCacheRef.current.delete(turnCacheKey);
            sessionTurnCacheRef.current.set(turnCacheKey, cached);
            setThinking(false);
            setAvatarEmotion('explaining');
            if (cached.actions.length > 0) {
              applyTeachingActions(cached.actions, {
                replaceAnnotations: params.replaceAnnotations,
                question: params.question,
              });
            }
            if (params.recordInChat && cached.display) {
              const cachedMsgId = `t_cache_${Date.now()}`;
              appendTeacherMessage({
                id: cachedMsgId,
                role: 'teacher',
                text: cached.display,
                spokenText: cached.voiceScript || undefined,
                replyChips: cached.replyChips,
                provider: cached.provider || 'session-cache',
                fallbackReason: cached.fallbackReason,
                latencyMs: 0,
                questionId: params.question.id,
                proactive: params.trigger.startsWith('proactive'),
                createdAt: new Date().toISOString(),
              });
              if (
                shouldAutoSpeak &&
                cached.voiceScript &&
                !params.trigger.startsWith('proactive')
              ) {
                void playTutorVoice(cachedMsgId, cached.voiceScript);
              }
            }
            return;
          }
        }
        const hasReadStaticExplanation = Boolean(
          params.hasReadStaticExplanation ||
            (chatMessagesRef.current || []).some(
              (m) =>
                m.questionId === params.question.id &&
                m.role === 'teacher' &&
                m.provider === 'tier0-static-explain'
            )
        );

        const tutorTimeout = createTimeoutAbortSignal(90_000);
        const tutorCombined = combineAbortSignals([controller.signal, tutorTimeout.signal]);
        cleanupTutorSignal = () => {
          tutorCombined.cleanup();
          tutorTimeout.cleanup();
        };
        const res = await fetch('/api/exam-tutor', {
          method: 'POST',
          headers,
          signal: tutorCombined.signal,
            body: JSON.stringify({
              stream: true,
              examId: exam.id,
              questionId: params.question.id,
              persona: 'minh',
              pedagogy: teacherSettings.pedagogy,
              backendMode: teacherSettings.backendMode,
              speedProfile: teacherSettings.speedProfile,
              localEndpoint: teacherSettings.localEndpoint,
              localModel: teacherSettings.localModel,
              trigger: params.trigger,
              userAnswer: params.userAnswer,
              studentMessage: params.studentMessage,
              wantsVoice: shouldAutoSpeak,
              hasReadStaticExplanation,
              chatHistory: (chatMessagesRef.current || [])
                .filter(
                  (m) =>
                    m.questionId === params.question.id &&
                    !/^Chọn câu cần hỏi hoặc bôi đen đoạn trên đề/i.test((m.text || '').trim())
                )
                .slice(-6)
                .map((m) => ({
                  role: m.role,
                  text: m.text,
                  questionId: m.questionId,
                })),
            pdfPageNumber: currentPageNum,
            pdfPageText: pageText || undefined,
            pdfPageImageBase64: pageImageBase64,
            activeAudioContext: listeningStateRef.current || undefined,
            ...(learnerDbSnapshot ? { learnerDbSnapshot } : {}),
            ...(mistakeFingerprint ? { mistakeFingerprint } : {}),
            studentWorkspace,
            learnerProfile: learnerProfile || undefined,
            customExamContext:
              exam.isCustomPdf || !exam.isLibraryDriveExam
                ? {
                    title: exam.title,
                    badge: exam.badge,
                    track: exam.track,
                    isCustomPdf: Boolean(exam.isCustomPdf),
                    questionNumber: params.question.number,
                    questionType: params.question.type,
                    partLabel: params.question.partLabel,
                    prompt: params.question.audioScript
                      ? `${params.question.prompt} [Audio script: "${params.question.audioScript}"]`
                      : params.question.prompt,
                    options: params.question.options,
                    correctAnswer: params.question.correctAnswer,
                    explanationVi: params.question.explanationVi,
                    trapNoteVi: params.question.trapNoteVi,
                    theoryFormula: params.question.theoryFormula,
                    isScanned: Boolean(pdfInfo?.isScanned || exam.pdfIsScanned),
                  }
                : undefined,
          }),
        });

        if (!mountedRef.current || controller.signal.aborted) return;

        const contentType = (res.headers.get('content-type') || '').toLowerCase();

        if (res.ok && contentType.includes('application/x-ndjson') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let ndBuf = '';
          let streamMsgId: string | null = null;
          let streamedText = '';
          let streamedVoiceClauses = 0;
          let streamInterrupted = false;
          let interruptedMessage = '';
          let interruptedReason: string | undefined;
          let finalData: {
            actions?: TeachingAction[];
            summaryText?: string;
            voiceScript?: string;
            replyChips?: string[];
            provider?: string;
            fallbackReason?: string;
            latencyMs?: number;
          } | null = null;

          const ensureStreamMsgId = () => {
            if (!streamMsgId) {
              streamMsgId = `t_${Date.now()}`;
              activeStreamMsgId = streamMsgId;
              const createdId = streamMsgId;
              appendTeacherMessage({
                id: createdId,
                role: 'teacher',
                text: streamedText || 'Đang giảng & ghi bảng trọng tâm...',
                questionId: params.question.id,
                replyChips: DEFAULT_STARTER_CHIPS,
                proactive: params.trigger.startsWith('proactive'),
                createdAt: new Date().toISOString(),
              });
            }
            return streamMsgId;
          };

          const activeVoicePreset = findTutorVoicePreset(
            teacherSettings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID
          );
          const isTwoChunkGeminiVoice = activeVoicePreset.provider === 'gemini';
          let sentFirstGeminiClause = false;
          const restGeminiClauses: string[] = [];
          let flushedRestGeminiVoice = false;

          const flushRestGeminiVoiceIfReady = () => {
            if (flushedRestGeminiVoice || restGeminiClauses.length === 0) return;
            flushedRestGeminiVoice = true;
            const targetId = ensureStreamMsgId();
            const merged = restGeminiClauses.join(' ').replace(/\s+/g, ' ').trim();
            if (merged) {
              streamedVoiceClauses += 1;
              enqueueTutorVoiceClause(targetId, merged);
            }
          };

          const processNdLine = (line: string) => {
            const trimmed = line.trim();
            if (!trimmed) return;
            let ev: Record<string, unknown>;
            try {
              ev = JSON.parse(trimmed) as Record<string, unknown>;
            } catch {
              return;
            }
            if (!mountedRef.current || controller.signal.aborted) return;

            if (ev.type === 'meta') {
              lastTimingMetaRef.current = ev;
              return;
            }

            if (ev.type === 'clause' && typeof ev.text === 'string' && ev.text.trim()) {
              if (
                params.recordInChat &&
                shouldAutoSpeak &&
                !params.trigger.startsWith('proactive')
              ) {
                setThinking(false);
                setAvatarEmotion('explaining');
                if (isTwoChunkGeminiVoice) {
                  if (!sentFirstGeminiClause) {
                    sentFirstGeminiClause = true;
                    const targetId = ensureStreamMsgId();
                    streamedVoiceClauses += 1;
                    enqueueTutorVoiceClause(targetId, ev.text.trim());
                  } else {
                    restGeminiClauses.push(ev.text.trim());
                  }
                } else {
                  const targetId = ensureStreamMsgId();
                  streamedVoiceClauses += 1;
                  enqueueTutorVoiceClause(targetId, ev.text);
                }
              }
            } else if (ev.type === 'delta' && typeof ev.text === 'string' && ev.text) {
              if (isTwoChunkGeminiVoice) {
                flushRestGeminiVoiceIfReady();
              }
              streamedText += ev.text;
              activeStreamedText = streamedText;
              setThinking(false);
              setAvatarEmotion('explaining');
              if (params.recordInChat) {
                const targetId = ensureStreamMsgId();
                const snapshot = streamedText;
                setChatMessages((prev) =>
                  prev.map((m) => (m.id === targetId ? { ...m, text: snapshot } : m))
                );
              }
            } else if (ev.type === 'error') {
              streamInterrupted = ev.interrupted !== false;
              interruptedMessage =
                typeof ev.message === 'string' && ev.message.trim()
                  ? ev.message.trim()
                  : 'Kết nối tới Cô My bị gián đoạn giữa chừng. Bạn bấm "Thử lại" nhé.';
              interruptedReason =
                typeof ev.reason === 'string' && ev.reason.trim()
                  ? ev.reason.trim()
                  : 'gemini-stream-interrupted';
              setThinking(false);
              setAvatarEmotion('idle');
              if (ev.quotaExceeded || ev.requiredPlanUpgrade) {
                setFallbackNotice({
                  reason: 'quota-exceeded',
                  message: interruptedMessage,
                  tone: 'warning',
                });
              }
              if (params.recordInChat) {
                if (streamMsgId) {
                  const targetId = streamMsgId;
                  const preservedText = stripSpeechMarkup(streamedText) || '';
                  setChatMessages((prev) =>
                    prev.map((m) =>
                      m.id === targetId
                        ? {
                            ...m,
                            text: preservedText || m.text,
                            interrupted: true,
                            interruptedMessage,
                            fallbackReason: interruptedReason,
                          }
                        : m
                    )
                  );
                } else {
                  const errMsgId = `t_${Date.now()}`;
                  streamMsgId = errMsgId;
                  activeStreamMsgId = errMsgId;
                  appendTeacherMessage({
                    id: errMsgId,
                    role: 'teacher',
                    text: interruptedMessage,
                    questionId: params.question.id,
                    interrupted: true,
                    interruptedMessage,
                    fallbackReason: interruptedReason,
                    replyChips: DEFAULT_STARTER_CHIPS,
                    createdAt: new Date().toISOString(),
                  });
                }
              }
            } else if (ev.type === 'replace_verified' && typeof ev.summaryText === 'string') {
              const verifiedText = stripSpeechMarkup(ev.summaryText);
              streamedText = verifiedText;
              activeStreamedText = verifiedText;
              setThinking(false);
              setAvatarEmotion('explaining');
              if (params.recordInChat && verifiedText) {
                const targetId = ensureStreamMsgId();
                const verifiedVoice =
                  typeof ev.voiceScript === 'string' ? ev.voiceScript.trim() : '';
                setChatMessages((prev) =>
                  prev.map((m) =>
                    m.id === targetId
                      ? {
                          ...m,
                          text: verifiedText,
                          ...(verifiedVoice ? { spokenText: verifiedVoice } : {}),
                        }
                      : m
                  )
                );
              }
            } else if (ev.type === 'done') {
              if (isTwoChunkGeminiVoice) {
                flushRestGeminiVoiceIfReady();
              }
              finalData = {
                actions: Array.isArray(ev.actions) ? (ev.actions as TeachingAction[]) : [],
                summaryText: typeof ev.summaryText === 'string' ? ev.summaryText : '',
                voiceScript: typeof ev.voiceScript === 'string' ? ev.voiceScript : '',
                replyChips: Array.isArray(ev.replyChips) ? (ev.replyChips as string[]) : [],
                provider: typeof ev.provider === 'string' ? ev.provider : undefined,
                fallbackReason:
                  typeof ev.fallbackReason === 'string' ? ev.fallbackReason : undefined,
                latencyMs: typeof ev.latencyMs === 'number' ? ev.latencyMs : undefined,
              };
            }
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            ndBuf += decoder.decode(value, { stream: true });
            const lines = ndBuf.split(/\r?\n/);
            ndBuf = lines.pop() || '';
            for (const line of lines) processNdLine(line);
          }
          // T5-07: Flush remaining multi-byte UTF-8 decoder buffer and trailing NDJSON line
          ndBuf += decoder.decode();
          if (ndBuf.trim()) {
            for (const tailLine of ndBuf.split(/\r?\n/)) {
              processNdLine(tailLine);
            }
          }

          if (!mountedRef.current || controller.signal.aborted) return;

          // AI-007: Treat premature EOF without { type: 'done' } as an interrupted stream
          if (!finalData && !streamInterrupted) {
            streamInterrupted = true;
            interruptedMessage =
              'Kết nối tới Cô My bị gián đoạn trước khi hoàn tất. Bấm Thử lại để tiếp tục nhé.';
            const targetId = streamMsgId;
            if (targetId) {
              setChatMessages((prev) =>
                prev.map((m) =>
                  m.id === targetId
                    ? {
                        ...m,
                        text: streamedText ? stripSpeechMarkup(streamedText) : interruptedMessage,
                        interrupted: true,
                        questionId: params.question.id,
                      }
                    : m
                )
              );
            } else if (params.recordInChat) {
              appendTeacherMessage({
                id: `t_eof_${Date.now()}`,
                role: 'teacher',
                text: streamedText ? stripSpeechMarkup(streamedText) : interruptedMessage,
                interrupted: true,
                questionId: params.question.id,
                createdAt: new Date().toISOString(),
              });
            }
          }

          if (streamInterrupted) {
            showToast(
              interruptedMessage || 'Kết nối tới Cô My bị gián đoạn giữa chừng.',
              'error'
            );
            setAvatarEmotion('idle');
            return;
          }

          const donePayload = finalData as {
            actions?: TeachingAction[];
            summaryText?: string;
            voiceScript?: string;
            replyChips?: string[];
            provider?: string;
            fallbackReason?: string;
            latencyMs?: number;
          } | null;

          const notice = formatTutorFallbackNotice(
            donePayload?.provider,
            donePayload?.fallbackReason
          );
          if (notice) {
            setFallbackNotice(notice);
          } else if (donePayload?.provider) {
            setFallbackNotice(null);
          }

          const finalActions = donePayload?.actions || [];
          if (finalActions.length > 0) {
            applyTeachingActions(finalActions, {
              replaceAnnotations: params.replaceAnnotations,
              question: params.question,
            });
          } else if (!streamedText) {
            setAvatarEmotion('idle');
            return;
          }

          const spokenJoin = finalActions
            .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
            .map((a) => a.text)
            .join('\n\n');
          const bestText =
            (donePayload?.summaryText && donePayload.summaryText.length >= spokenJoin.length
              ? donePayload.summaryText
              : '') ||
            (streamedText && streamedText.length >= spokenJoin.length ? streamedText : '') ||
            spokenJoin ||
            donePayload?.summaryText ||
            streamedText;
          const display = stripSpeechMarkup(bestText);
          const voiceScript = (donePayload?.voiceScript || '').trim();
          const finalChips =
            Array.isArray(donePayload?.replyChips) && donePayload.replyChips.length > 0
              ? donePayload.replyChips
              : DEFAULT_STARTER_CHIPS;

          const isOfflineFallbackTurn =
            Boolean(donePayload?.fallbackReason) || donePayload?.provider === 'offline-coach';
          if (eligibleForSessionCache && display && !isOfflineFallbackTurn) {
            const cache = sessionTurnCacheRef.current;
            if (cache.has(turnCacheKey)) cache.delete(turnCacheKey);
            cache.set(turnCacheKey, {
              actions: finalActions,
              display,
              voiceScript,
              replyChips: finalChips,
              provider: donePayload?.provider,
              fallbackReason: donePayload?.fallbackReason,
            });
            while (cache.size > CLIENT_TURN_CACHE_MAX_ENTRIES) {
              const oldestKey = cache.keys().next().value;
              if (oldestKey === undefined) break;
              cache.delete(oldestKey);
            }
          }

          if (params.recordInChat && display) {
            const finalMsgId = streamMsgId || `t_${Date.now()}`;
            if (streamMsgId) {
              const targetId = streamMsgId;
              setChatMessages((prev) =>
                prev.map((m) =>
                  m.id === targetId
                    ? {
                        ...m,
                        text: display,
                        spokenText: voiceScript || undefined,
                        replyChips: finalChips,
                        provider: donePayload?.provider,
                        fallbackReason: donePayload?.fallbackReason,
                        latencyMs: donePayload?.latencyMs,
                      }
                    : m
                )
              );
            } else {
              appendTeacherMessage({
                id: finalMsgId,
                role: 'teacher',
                text: display,
                spokenText: voiceScript || undefined,
                replyChips: finalChips,
                provider: donePayload?.provider,
                fallbackReason: donePayload?.fallbackReason,
                latencyMs: donePayload?.latencyMs,
                questionId: params.question.id,
                proactive: params.trigger.startsWith('proactive'),
                createdAt: new Date().toISOString(),
              });
            }
            if (
              shouldAutoSpeak &&
              voiceScript &&
              streamedVoiceClauses === 0 &&
              !params.trigger.startsWith('proactive')
            ) {
              void playTutorVoice(finalMsgId, voiceScript);
            }
          }
          return;
        }

        const data = (await res.json().catch(() => null)) as {
          actions?: TeachingAction[];
          summaryText?: string;
          replyChips?: string[];
          provider?: string;
          fallbackReason?: string;
          latencyMs?: number;
          error?: string;
        } | null;

        if (!mountedRef.current || controller.signal.aborted) return;
        if (!res.ok || !data || !Array.isArray(data.actions)) {
          const errMsg =
            res.status === 429
              ? data?.error ||
                'Hệ thống đang bận tạm thời. Bạn đợi 15–30 giây rồi bấm thử lại nhé.'
              : data?.error || 'Cô My tạm thời bận, bạn thử lại nhé.';
          if (res.status === 429 || res.status === 403) {
            setFallbackNotice({
              reason: res.status === 403 ? 'quota-limit-403' : 'gemini-rate-limited-429',
              message: errMsg,
              tone: 'warning',
            });
          }
          if (params.recordInChat) {
            appendTeacherMessage({
              id: `t_err_${Date.now()}`,
              role: 'teacher',
              text: errMsg,
              interrupted: true,
              questionId: params.question.id,
              createdAt: new Date().toISOString(),
            });
          }
          showToast(errMsg, 'error');
          setAvatarEmotion('idle');
          return;
        }

        const jsonNotice = formatTutorFallbackNotice(data.provider, data.fallbackReason);
        if (jsonNotice) {
          setFallbackNotice(jsonNotice);
        } else if (data.provider) {
          setFallbackNotice(null);
        }

        if (data.actions.length === 0) {
          setAvatarEmotion('idle');
          return;
        }

        applyTeachingActions(data.actions, {
          replaceAnnotations: params.replaceAnnotations,
          question: params.question,
        });

        const spokenJoin = data.actions
          .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
          .map((a) => a.text)
          .join('\n\n');
        const display = stripSpeechMarkup(spokenJoin || data.summaryText || '');

        if (params.recordInChat && display) {
          appendTeacherMessage({
            id: `t_${Date.now()}`,
            role: 'teacher',
            text: display,
            replyChips:
              Array.isArray(data.replyChips) && data.replyChips.length > 0
                ? data.replyChips
                : DEFAULT_STARTER_CHIPS,
            provider: data.provider,
            fallbackReason: data.fallbackReason,
            latencyMs: data.latencyMs,
            proactive: params.trigger.startsWith('proactive'),
            createdAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        if (mountedRef.current && activeStreamMsgId && activeStreamedText) {
          const targetId = activeStreamMsgId;
          const preserved = stripSpeechMarkup(activeStreamedText);
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === targetId
                ? {
                    ...m,
                    text: preserved || m.text,
                    interrupted: true,
                    interruptedMessage:
                      'Kết nối tới Cô My bị ngắt giữa chừng. Bạn bấm "Thử lại" nhé.',
                    fallbackReason: 'client-stream-interrupted',
                  }
                : m
            )
          );
          showToast('Kết nối tới Cô My bị ngắt giữa chừng. Bạn bấm "Thử lại" nhé.', 'error');
        } else if (mountedRef.current) {
          const networkMsg =
            'Không thể kết nối tới Cô My lúc này (mạng chập chờn hoặc máy chủ đang bận). Bạn bấm "Thử lại" nhé.';
          if (params.recordInChat) {
            appendTeacherMessage({
              id: `t_err_${Date.now()}`,
              role: 'teacher',
              text: networkMsg,
              interrupted: true,
              interruptedMessage: networkMsg,
              fallbackReason: 'client-network-error',
              questionId: params.question.id,
              createdAt: new Date().toISOString(),
            });
          }
          showToast(networkMsg, 'error');
        }
        setAvatarEmotion('idle');
      } finally {
        cleanupTutorSignal?.();
        if (mountedRef.current && tutorAbortRef.current === controller) {
          tutorAbortRef.current = null;
          setThinking(false);
        }
      }
    },
    [
      exam.id,
      exam.badge,
      exam.durationMin,
      exam.isCustomPdf,
      exam.isLibraryDriveExam,
      exam.questions.length,
      exam.skill,
      exam.title,
      exam.track,
      exam.pdfIsScanned,
      geminiApiKey,
      teacherSettings.pedagogy,
      teacherSettings.backendMode,
      teacherSettings.speedProfile,
      teacherSettings.localEndpoint,
      teacherSettings.localModel,
      teacherSettings.voiceEnabled,
      teacherSettings.aoedeSaveMode,
      teacherSettings.tutorVoiceId,
      learnerProfile,
      activePdfPage,
      ocrPagesText,
      pdfInfo,
      latexSource,
      paperMode,
      pdfViewerRef,
      preloadedTranscriptRef,
      preloadedSegmentsRef,
      listeningStateRef,
      chatMessagesRef,
      buildStudentWorkspaceSnapshot,
      applyTeachingActions,
      appendTeacherMessage,
      setChatMessages,
      setThinking,
      setAvatarEmotion,
      enqueueTutorVoiceClause,
      playTutorVoice,
      showToast,
    ]
  );

  const retryLastTutorTurn = useCallback(() => {
    const last = lastTurnParamsRef.current;
    if (!last) return;
    void requestTeacherTurn({ ...last, forceRefresh: true });
  }, [requestTeacherTurn]);

  return {
    requestTeacherTurn,
    abortTutorTurn,
    retryLastTutorTurn,
    fallbackNotice,
    dismissFallbackNotice,
  };
}
