'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  PenTool,
  RefreshCw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { BilingualVoicePlayer, stripSpeechMarkup, warmupTutorVoice } from '@/lib/bilingual-speech';
import { useWordNestStore } from '@/store/useWordNestStore';

interface SpeakingPromptItem {
  id: string;
  partLabel: string;
  topic: string;
  question: string;
  cuePoints?: string[];
  targetSec: number;
}

interface WritingPromptItem {
  id: string;
  taskLabel: string;
  topic: string;
  prompt: string;
  targetWords: number;
}

const SPEAKING_PROMPTS: SpeakingPromptItem[] = [
  {
    id: 'sp-p1-work',
    partLabel: 'IELTS Speaking Part 1',
    topic: 'Work, Study & Daily Routine',
    question:
      'What part of your daily study or work routine do you enjoy the most, and why?',
    targetSec: 40,
  },
  {
    id: 'sp-p1-tech',
    partLabel: 'IELTS Speaking Part 1',
    topic: 'Technology & AI Learning',
    question:
      'Do you prefer learning new skills from an online tool or from a human teacher? Why?',
    targetSec: 45,
  },
  {
    id: 'sp-p2-skill',
    partLabel: 'IELTS Speaking Part 2 (Cue Card)',
    topic: 'A Difficult Skill You Learned',
    question:
      'Describe a practical skill that took you a long time to learn.',
    cuePoints: [
      'What the skill was and when you started learning it',
      'What challenges you faced along the way',
      'How you overcame those obstacles',
      'Explain why this skill is valuable to you today',
    ],
    targetSec: 120,
  },
  {
    id: 'sp-p3-ai',
    partLabel: 'IELTS Speaking Part 3 (Discussion)',
    topic: 'Future of Education',
    question:
      'In what ways might artificial intelligence change the role of traditional classroom teachers over the next decade?',
    targetSec: 70,
  },
];

const WRITING_PROMPTS: WritingPromptItem[] = [
  {
    id: 'wr-t2-ai-edu',
    taskLabel: 'IELTS Writing Task 2 · Opinion',
    topic: 'AI Tutors vs Human Teachers',
    prompt:
      'Some people believe that AI-powered tutors will eventually replace human teachers in schools and universities. To what extent do you agree or disagree?',
    targetWords: 250,
  },
  {
    id: 'wr-t2-remote',
    taskLabel: 'IELTS Writing Task 2 · Discussion',
    topic: 'Remote Work & Urban Life',
    prompt:
      'Many companies now allow employees to work from home full-time. Discuss the advantages and disadvantages of this trend for both workers and cities.',
    targetWords: 250,
  },
  {
    id: 'wr-t1-summary',
    taskLabel: 'IELTS Writing Task 1 · Overview Drill',
    topic: 'Renewable Energy Growth (2015–2025)',
    prompt:
      'Write a clear 100–150 word overview and key comparison explaining a sharp rise in solar power (from 8% to 34%) alongside a steady decline in coal usage (from 46% to 19%) between 2015 and 2025.',
    targetWords: 120,
  },
];

interface SpeakingEvalResponse {
  provider: string;
  transcript?: string;
  estimatedBand: number;
  criteria: {
    fluency: number;
    lexical: number;
    grammar: number;
    pronunciation: number;
  };
  mentorReplyVi: string;
  pronunciationTipsVi: string[];
  band8Upgrade: string;
  followUpQuestion: string;
}

interface WritingEvalResponse {
  provider: string;
  estimatedBand: number;
  wordCount: number;
  criteria: {
    taskResponse: number;
    coherence: number;
    lexical: number;
    grammar: number;
  };
  mentorReplyVi: string;
  strengthsVi: string[];
  fixes: Array<{ original: string; upgraded: string; reasonVi: string }>;
  band8SampleParagraph?: string;
}

interface SpeakingWritingStudioProps {
  initialSkill: 'speaking' | 'writing';
  onBack: () => void;
}

export function SpeakingWritingStudio({ initialSkill, onBack }: SpeakingWritingStudioProps) {
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const showToast = useWordNestStore((s) => s.showToast);
  const recordActivity = useWordNestStore((s) => s.recordActivity);

  const [skill, setSkill] = useState<'speaking' | 'writing'>(initialSkill);

  // Speaking state
  const [spIdx, setSpIdx] = useState(0);
  const [customSpQuestion, setCustomSpQuestion] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [spDraftText, setSpDraftText] = useState('');
  const [spLoading, setSpLoading] = useState(false);
  const [spResult, setSpResult] = useState<SpeakingEvalResponse | null>(null);

  // Writing state
  const [wrIdx, setWrIdx] = useState(0);
  const [essay, setEssay] = useState('');
  const [wrLoading, setWrLoading] = useState(false);
  const [wrResult, setWrResult] = useState<WritingEvalResponse | null>(null);

  // Voice playback state
  const [speakingVoice, setSpeakingVoice] = useState(false);
  const voicePlayerRef = useRef<BilingualVoicePlayer | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const currentSp = SPEAKING_PROMPTS[spIdx] || SPEAKING_PROMPTS[0];
  const activeSpQuestion = customSpQuestion || currentSp.question;
  const currentWr = WRITING_PROMPTS[wrIdx] || WRITING_PROMPTS[0];
  const essayWordCount = essay.trim() ? essay.trim().split(/\s+/).filter(Boolean).length : 0;

  useEffect(() => {
    mountedRef.current = true;
    warmupTutorVoice();
    const player = new BilingualVoicePlayer();
    voicePlayerRef.current = player;
    return () => {
      mountedRef.current = false;
      player.dispose();
      abortRef.current?.abort();
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recordedUrl) {
        try {
          URL.revokeObjectURL(recordedUrl);
        } catch {
          // Ignore
        }
      }
    };
  }, [recordedUrl]);

  const stopVoice = () => {
    voicePlayerRef.current?.stop();
    setSpeakingVoice(false);
  };

  const playMentorVoice = (markup: string) => {
    if (!markup.trim()) return;
    void voicePlayerRef.current?.speak(markup, {
      persona: 'minh',
      voiceId: teacherSettings.voiceId || 'namminh_vi',
      vieneuVoice: teacherSettings.vieneuVoice || 'Adam',
      rate: teacherSettings.voiceRate,
      onSpeakingChange: (s) => {
        if (mountedRef.current) setSpeakingVoice(s);
      },
    });
  };

  const toggleSpeakingRecord = async () => {
    if (isRecording) {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        setIsRecording(false);
      }
      return;
    }

    stopVoice();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showToast('Thiết bị không hỗ trợ thu âm Micro — bạn có thể gõ câu trả lời nháp bên dưới.', 'default');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const chunks: BlobPart[] = [];
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        if (!mountedRef.current) return;
        setIsRecording(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size >= 400) {
          setRecordedBlob(blob);
          setRecordedUrl(URL.createObjectURL(blob));
        }
      };

      setRecordedBlob(null);
      setRecordedUrl(null);
      setRecordSec(0);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSec((s) => s + 1);
      }, 1000);
      recorder.start();
    } catch {
      showToast('Không thể mở Micro (vui lòng cấp quyền Micro cho WordNest).', 'error');
    }
  };

  const handleEvaluateSpeaking = async () => {
    if (!recordedBlob && !spDraftText.trim()) {
      showToast('Hãy bấm Micro trả lời (hoặc gõ nháp) trước khi nhờ Thầy Tấn Tài chấm nhé!', 'default');
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setSpLoading(true);
    setSpResult(null);

    try {
      const headers: Record<string, string> = {};
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const form = new FormData();
      form.append('mode', 'speaking_eval');
      form.append(
        'meta',
        JSON.stringify({
          partLabel: customSpQuestion ? 'IELTS Speaking Follow-up' : currentSp.partLabel,
          question: activeSpQuestion,
          typedAnswer: spDraftText.trim(),
        })
      );
      if (recordedBlob) {
        form.append('audio', recordedBlob, 'speaking.webm');
      }

      const res = await fetch('/api/tutor-companion', {
        method: 'POST',
        headers,
        body: form,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
      });
      const data = (await res.json().catch(() => null)) as (SpeakingEvalResponse & { error?: string }) | null;
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !data?.mentorReplyVi) {
        showToast(data?.error || 'Không thể chấm bài nói lúc này.', 'error');
        return;
      }
      setSpResult(data);
      recordActivity();
      if (teacherSettings.voiceEnabled) {
        playMentorVoice(data.mentorReplyVi);
      }
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) showToast('Lỗi kết nối khi chấm IELTS Speaking.', 'error');
    } finally {
      if (mountedRef.current && abortRef.current === controller) {
        abortRef.current = null;
        setSpLoading(false);
      }
    }
  };

  const handleEvaluateWriting = async () => {
    if (essayWordCount < 15) {
      showToast('Viết tối thiểu 15 từ để Thầy Tấn Tài chấm & sửa từng câu cho bạn nhé!', 'default');
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setWrLoading(true);
    setWrResult(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const res = await fetch('/api/tutor-companion', {
        method: 'POST',
        headers,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
        body: JSON.stringify({
          mode: 'writing_eval',
          taskLabel: currentWr.taskLabel,
          prompt: currentWr.prompt,
          essay: essay.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as (WritingEvalResponse & { error?: string }) | null;
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !data?.mentorReplyVi) {
        showToast(data?.error || 'Không thể chấm bài viết lúc này.', 'error');
        return;
      }
      setWrResult(data);
      recordActivity();
      if (teacherSettings.voiceEnabled) {
        playMentorVoice(data.mentorReplyVi);
      }
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) showToast('Lỗi kết nối khi chấm IELTS Writing.', 'error');
    } finally {
      if (mountedRef.current && abortRef.current === controller) {
        abortRef.current = null;
        setWrLoading(false);
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-10">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopVoice();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại Phòng Đề
          </button>
          <div>
            <h1 className="font-serif-display text-lg sm:text-xl font-bold">
              Kèm 1-1 IELTS Speaking &amp; Writing cùng Thầy Tấn Tài
            </h1>
            <p className="text-xs" style={{ color: 'var(--text3)' }}>
              Nghe âm thanh thật chấm phát âm · Chấm chuẩn 4 tiêu chí IELTS · Nâng cấp câu trả lời Band 8.0+
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-2xl border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
          <button
            type="button"
            onClick={() => {
              stopVoice();
              setSkill('speaking');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: skill === 'speaking' ? '#1E5648' : 'transparent',
              color: skill === 'speaking' ? '#fff' : 'var(--text2)',
            }}
          >
            <Mic className="w-3.5 h-3.5" />
            Speaking 1-1
          </button>
          <button
            type="button"
            onClick={() => {
              stopVoice();
              setSkill('writing');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: skill === 'writing' ? '#1E5648' : 'transparent',
              color: skill === 'writing' ? '#fff' : 'var(--text2)',
            }}
          >
            <PenTool className="w-3.5 h-3.5" />
            Writing 1-1
          </button>
        </div>
      </div>

      {skill === 'speaking' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Speaking Prompt & Recorder */}
          <div
            className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'rgba(30,86,72,0.12)', color: '#1E5648' }}
              >
                {customSpQuestion ? 'Câu hỏi nối tiếp từ Giám khảo' : currentSp.partLabel}
              </span>
              <div className="flex items-center gap-1.5">
                {SPEAKING_PROMPTS.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      stopVoice();
                      setSpIdx(i);
                      setCustomSpQuestion(null);
                      setSpResult(null);
                      setRecordedBlob(null);
                      setRecordedUrl(null);
                    }}
                    className="w-7 h-7 rounded-lg text-xs font-bold border cursor-pointer"
                    style={{
                      backgroundColor: !customSpQuestion && spIdx === i ? 'var(--accent)' : 'var(--bg)',
                      color: !customSpQuestion && spIdx === i ? '#fff' : 'var(--text2)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl p-4 border space-y-2" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-serif-display text-base font-semibold leading-snug">
                  &ldquo;{activeSpQuestion}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() =>
                    speakingVoice
                      ? stopVoice()
                      : playMentorVoice(`<en>${activeSpQuestion}</en>`)
                  }
                  className="p-2 rounded-xl border shrink-0 cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                  title={speakingVoice ? 'Dừng đọc' : 'Nghe Thầy Tấn Tài đọc câu hỏi'}
                  aria-label="Nghe câu hỏi Speaking"
                >
                  {speakingVoice ? (
                    <Square className="w-3.5 h-3.5 fill-current" style={{ color: '#DC2626' }} />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" style={{ color: '#1E5648' }} />
                  )}
                </button>
              </div>
              {!customSpQuestion && currentSp.cuePoints && (
                <ul className="list-disc pl-5 text-xs space-y-1 pt-1" style={{ color: 'var(--text2)' }}>
                  {currentSp.cuePoints.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Voice Recorder */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void toggleSpeakingRecord()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-white cursor-pointer transition-transform active:scale-95"
                style={{ backgroundColor: isRecording ? '#DC2626' : '#1E5648' }}
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {isRecording
                  ? `Đang thu âm (${recordSec}s) · Bấm để dừng`
                  : recordedBlob
                    ? 'Thu âm lại'
                    : 'Bấm Micro trả lời trực tiếp'}
              </button>

              <button
                type="button"
                disabled={spLoading || isRecording || (!recordedBlob && !spDraftText.trim())}
                onClick={() => void handleEvaluateSpeaking()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {spLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {spLoading ? 'Thầy Tấn Tài đang nghe & chấm...' : 'Gửi Thầy Tấn Tài chấm Band'}
              </button>
            </div>

            {recordedUrl && (
              <div className="rounded-2xl p-3 border space-y-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}>
                <div className="text-[11px] font-semibold" style={{ color: 'var(--text3)' }}>
                  Bản thu âm của bạn ({recordSec}s) — Thầy Tấn Tài sẽ nghe trực tiếp file này:
                </div>
                <audio controls src={recordedUrl} className="w-full h-9" />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold block" style={{ color: 'var(--text3)' }}>
                Hoặc ghi chú / nháp câu trả lời (không bắt buộc nếu đã thu âm):
              </label>
              <textarea
                rows={3}
                value={spDraftText}
                onChange={(e) => setSpDraftText(e.target.value)}
                placeholder="Gõ nháp ý tưởng hoặc câu trả lời tiếng Anh nếu bạn đang ở nơi không tiện nói..."
                className="w-full rounded-2xl border p-3 text-xs leading-relaxed outline-none resize-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>

          {/* Right: Thầy Tấn Tài Speaking Band Scorecard & Feedback */}
          <div
            className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {!spResult ? (
              <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Sparkles className="w-8 h-8" style={{ color: '#1E5648' }} />
                <div className="font-serif-display font-bold text-base">
                  Phòng chấm IELTS Speaking 1-1
                </div>
                <p className="text-xs max-w-sm leading-relaxed" style={{ color: 'var(--text3)' }}>
                  Bấm <strong>Micro</strong> trả lời tự nhiên trong 30–90 giây rồi gửi. Thầy Tấn Tài sẽ nghe trực tiếp giọng nói của bạn để chấm 4 tiêu chí IELTS, chỉ lỗi phát âm/âm cuối và nâng cấp câu trả lời lên Band 8.0+.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                      Điểm ước lượng IELTS Speaking
                    </div>
                    <div className="font-serif-display text-2xl font-bold" style={{ color: '#1E5648' }}>
                      Band {spResult.estimatedBand.toFixed(1)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakingVoice ? stopVoice() : playMentorVoice(spResult.mentorReplyVi)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                  >
                    {speakingVoice ? (
                      <Square className="w-3.5 h-3.5 fill-current" style={{ color: '#DC2626' }} />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" style={{ color: '#1E5648' }} />
                    )}
                    {speakingVoice ? 'Dừng nói' : 'Nghe Thầy nhận xét'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: 'Fluency', val: spResult.criteria.fluency },
                    { label: 'Lexical', val: spResult.criteria.lexical },
                    { label: 'Grammar', val: spResult.criteria.grammar },
                    { label: 'Pronunciation', val: spResult.criteria.pronunciation },
                  ].map((c) => (
                    <div
                      key={c.label}
                      className="rounded-2xl border p-2.5 text-center"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="text-[10px] font-semibold" style={{ color: 'var(--text3)' }}>
                        {c.label}
                      </div>
                      <div className="text-base font-bold mt-0.5">{c.val.toFixed(1)}</div>
                    </div>
                  ))}
                </div>

                <div
                  className="rounded-2xl p-3.5 border text-xs leading-relaxed space-y-1.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="font-bold text-[11px]" style={{ color: '#1E5648' }}>
                    Nhận xét trực tiếp của Thầy Tấn Tài:
                  </div>
                  <p>{stripSpeechMarkup(spResult.mentorReplyVi)}</p>
                </div>

                {spResult.pronunciationTipsVi.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--text2)' }}>
                      Điểm phát âm &amp; ngữ điệu cần chỉnh ngay:
                    </div>
                    <ul className="space-y-1 text-xs" style={{ color: 'var(--text2)' }}>
                      {spResult.pronunciationTipsVi.map((tip, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {spResult.band8Upgrade && (
                  <div
                    className="rounded-2xl p-3.5 border space-y-1.5"
                    style={{ backgroundColor: 'var(--green-soft)', borderColor: 'var(--green-border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold" style={{ color: 'var(--green-text)' }}>
                        Phiên bản nâng cấp Band 8.0+ (giữ đúng ý của bạn):
                      </span>
                      <button
                        type="button"
                        onClick={() => playMentorVoice(`<en>${spResult.band8Upgrade}</en>`)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white/80 cursor-pointer"
                        style={{ color: '#1E5648' }}
                      >
                        <Volume2 className="w-3 h-3" />
                        Nghe mẫu
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                      {spResult.band8Upgrade}
                    </p>
                  </div>
                )}

                {spResult.followUpQuestion && (
                  <div
                    className="rounded-2xl p-3 border flex items-center justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="text-xs min-w-0">
                      <span className="font-bold block text-[11px]" style={{ color: 'var(--accent)' }}>
                        Câu hỏi nối tiếp từ Giám khảo:
                      </span>
                      <span>{spResult.followUpQuestion}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomSpQuestion(spResult.followUpQuestion);
                        setSpResult(null);
                        setRecordedBlob(null);
                        setRecordedUrl(null);
                        setSpDraftText('');
                        playMentorVoice(`<en>${spResult.followUpQuestion}</en>`);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white shrink-0 cursor-pointer"
                      style={{ backgroundColor: '#1E5648' }}
                    >
                      <RefreshCw className="w-3 h-3" />
                      Trả lời tiếp
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Writing Prompt & Editor */}
          <div
            className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'rgba(30,86,72,0.12)', color: '#1E5648' }}
              >
                {currentWr.taskLabel}
              </span>
              <div className="flex items-center gap-1.5">
                {WRITING_PROMPTS.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setWrIdx(i);
                      setWrResult(null);
                    }}
                    className="w-7 h-7 rounded-lg text-xs font-bold border cursor-pointer"
                    style={{
                      backgroundColor: wrIdx === i ? 'var(--accent)' : 'var(--bg)',
                      color: wrIdx === i ? '#fff' : 'var(--text2)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl p-4 border text-xs sm:text-sm font-medium leading-relaxed"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              {currentWr.prompt}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                <span>Bài viết tiếng Anh của bạn:</span>
                <span className="font-bold">
                  {essayWordCount} / {currentWr.targetWords} từ khuyến nghị
                </span>
              </div>
              <textarea
                rows={11}
                value={essay}
                onChange={(e) => setEssay(e.target.value)}
                placeholder="Viết bài luận (hoặc 1 đoạn thân bài để Thầy Tấn Tài sửa chi tiết)..."
                className="w-full rounded-2xl border p-3.5 text-xs sm:text-sm leading-relaxed outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>

            <button
              type="button"
              disabled={wrLoading || essayWordCount < 15}
              onClick={() => void handleEvaluateWriting()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: '#1E5648' }}
            >
              {wrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {wrLoading ? 'Thầy Tấn Tài đang chấm 4 tiêu chí & sửa từng câu...' : 'Chấm Band & Sửa bài 1-1 cùng Thầy Tấn Tài'}
            </button>
          </div>

          {/* Right: Writing Scorecard & Line-by-line Fixes */}
          <div
            className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {!wrResult ? (
              <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center p-6 space-y-2">
                <PenTool className="w-8 h-8" style={{ color: '#1E5648' }} />
                <div className="font-serif-display font-bold text-base">
                  Phòng chấm &amp; nâng cấp IELTS Writing 1-1
                </div>
                <p className="text-xs max-w-sm leading-relaxed" style={{ color: 'var(--text3)' }}>
                  Viết thử 1 đoạn hoặc nguyên bài ở khung bên trái. Thầy Tấn Tài sẽ chấm 4 tiêu chí (TR, CC, LR, GRA), chỉ từng câu lỗi kèm bản sửa Band 8.0+ và giải thích bằng giọng nói tự nhiên.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                      Điểm ước lượng IELTS Writing ({wrResult.wordCount} từ)
                    </div>
                    <div className="font-serif-display text-2xl font-bold" style={{ color: '#1E5648' }}>
                      Band {wrResult.estimatedBand.toFixed(1)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakingVoice ? stopVoice() : playMentorVoice(wrResult.mentorReplyVi)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                  >
                    {speakingVoice ? (
                      <Square className="w-3.5 h-3.5 fill-current" style={{ color: '#DC2626' }} />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" style={{ color: '#1E5648' }} />
                    )}
                    {speakingVoice ? 'Dừng nói' : 'Nghe Thầy nhận xét'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: 'Task Resp.', val: wrResult.criteria.taskResponse },
                    { label: 'Coherence', val: wrResult.criteria.coherence },
                    { label: 'Lexical', val: wrResult.criteria.lexical },
                    { label: 'Grammar', val: wrResult.criteria.grammar },
                  ].map((c) => (
                    <div
                      key={c.label}
                      className="rounded-2xl border p-2.5 text-center"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="text-[10px] font-semibold" style={{ color: 'var(--text3)' }}>
                        {c.label}
                      </div>
                      <div className="text-base font-bold mt-0.5">{c.val.toFixed(1)}</div>
                    </div>
                  ))}
                </div>

                <div
                  className="rounded-2xl p-3.5 border text-xs leading-relaxed"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="font-bold text-[11px] mb-1" style={{ color: '#1E5648' }}>
                    Nhận xét tổng quan của Thầy Tấn Tài:
                  </div>
                  {stripSpeechMarkup(wrResult.mentorReplyVi)}
                </div>

                {wrResult.fixes.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--text2)' }}>
                      Sửa trực tiếp từng câu (Gốc → Band 8.0+):
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {wrResult.fixes.map((fix, i) => (
                        <div
                          key={i}
                          className="rounded-2xl border p-3 text-xs space-y-1"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <div className="line-through opacity-75" style={{ color: 'var(--red-text)' }}>
                            {fix.original}
                          </div>
                          <div className="font-semibold" style={{ color: 'var(--green-text)' }}>
                            → {fix.upgraded}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                            {fix.reasonVi}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {wrResult.band8SampleParagraph && (
                  <div
                    className="rounded-2xl p-3.5 border space-y-1"
                    style={{ backgroundColor: 'var(--green-soft)', borderColor: 'var(--green-border)' }}
                  >
                    <div className="text-[11px] font-bold" style={{ color: 'var(--green-text)' }}>
                      Đoạn mẫu nâng cấp Band 8.0+:
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                      {wrResult.band8SampleParagraph}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
