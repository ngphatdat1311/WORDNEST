'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  GraduationCap,
  Headphones,
  KeyRound,
  Loader2,
  RotateCcw,
  Target,
  Trophy,
  Volume2,
  Wand2,
} from 'lucide-react';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { addDaysToDateKey, getEffectiveStreakCount, localDateKey } from '@/lib/srs';
import { speakEnglish } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import { WordType } from '@/types/wordnest';

const POS_LABELS: Record<WordType, string> = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adj: 'Tính từ',
  adv: 'Trạng từ',
  phrase: 'Cụm từ',
  other: 'Khác',
};

export function ProgressView() {
  const words = useWordNestStore((s) => s.words);
  const streak = useWordNestStore((s) => s.streak);
  const dailyGoal = useWordNestStore((s) => s.dailyGoal);
  const setDailyGoal = useWordNestStore((s) => s.setDailyGoal);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const placementProfile = useWordNestStore((s) => s.placementProfile);
  const quizStats = useWordNestStore((s) => s.quizStats);
  const examHistory = useWordNestStore((s) => s.examHistory);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const cloudSync = useWordNestStore((s) => s.cloudSync);
  const updateCloudSync = useWordNestStore((s) => s.updateCloudSync);
  const bulkUpdateWords = useWordNestStore((s) => s.bulkUpdateWords);
  const resetLearningProgress = useWordNestStore((s) => s.resetLearningProgress);
  const showToast = useWordNestStore((s) => s.showToast);

  const [confirmReset, setConfirmReset] = useState(false);
  const [geminiDraft, setGeminiDraft] = useState<string | null>(null);
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiStatus, setGeminiStatus] = useState<'idle' | 'ok' | 'fallback'>('idle');
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);

  const effectiveGeminiDraft = geminiDraft !== null ? geminiDraft : cloudSync.geminiApiKey || '';

  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
    };
  }, []);

  const masteredCount = useMemo(() => words.filter((w) => w.mastery >= 3).length, [words]);
  const missingPhoneticWords = useMemo(
    () => words.filter((w) => !w.phonetic || !w.phonetic.trim()),
    [words]
  );

  const totalDictationSentences = useMemo(
    () =>
      Object.values(dictationProgress).reduce(
        (sum, p) => sum + p.completedSegmentIds.length,
        0
      ),
    [dictationProgress]
  );

  const difficultWords = useMemo(
    () =>
      words
        .filter((w) => !w.suspended && (w.seen || 0) >= 2 && w.mastery < 2)
        .sort((a, b) => (b.seen - b.known) - (a.seen - a.known))
        .slice(0, 6),
    [words]
  );

  const levelStats = useMemo(() => {
    const counts = { easy: 0, medium: 0, hard: 0 };
    words.forEach((w) => {
      counts[w.level] = (counts[w.level] || 0) + 1;
    });
    return counts;
  }, [words]);

  const posStats = useMemo(() => {
    const counts: Record<WordType, number> = {
      noun: 0,
      verb: 0,
      adj: 0,
      adv: 0,
      phrase: 0,
      other: 0,
    };
    words.forEach((w) => {
      counts[w.type] = (counts[w.type] || 0) + 1;
    });
    return counts;
  }, [words]);

  const todayKey = localDateKey();
  const todayCount = streak.history[todayKey] || 0;
  const goalPct = Math.min(100, Math.round((todayCount / Math.max(1, dailyGoal)) * 100));

  const effectiveStreakCount = useMemo(
    () => getEffectiveStreakCount(streak, todayKey),
    [streak, todayKey]
  );

  const heatmapDays = useMemo(() => {
    const frozenSet = new Set(streak.frozenDates || []);
    const now = new Date();
    const todayDow = (now.getDay() + 6) % 7;
    const totalDays = 19 * 7 + (todayDow + 1);
    const days: Array<{ key: string; count: number; frozen: boolean }> = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const k = addDaysToDateKey(todayKey, -i);
      days.push({ key: k, count: streak.history[k] || 0, frozen: frozenSet.has(k) });
    }
    return days;
  }, [streak.history, streak.frozenDates, todayKey]);

  const handleBatchAutoPhonetic = async () => {
    if (!missingPhoneticWords.length || batchProgress) return;
    batchAbortRef.current?.abort();
    const controller = new AbortController();
    batchAbortRef.current = controller;

    const targets = missingPhoneticWords.slice(0, 25);
    setBatchProgress({ done: 0, total: targets.length });
    const collectedPatches: Array<{ id: string; patch: { phonetic: string; type: WordType } }> = [];

    try {
      for (let i = 0; i < targets.length; i++) {
        if (controller.signal.aborted) break;
        const w = targets[i];
        try {
          const res = await fetch(`/api/lookup?word=${encodeURIComponent(w.word)}`, {
            signal: controller.signal,
          });
          if (res.ok) {
            const data = await res.json();
            if (!controller.signal.aborted && data.phonetic) {
              collectedPatches.push({
                id: w.id,
                patch: {
                  phonetic: data.phonetic,
                  type: w.type === 'other' && data.type ? data.type : w.type,
                },
              });
            }
          }
        } catch (err) {
          if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
            break;
          }
        }
        if (!controller.signal.aborted) {
          setBatchProgress({ done: i + 1, total: targets.length });
        }
      }
      if (collectedPatches.length > 0) {
        bulkUpdateWords(collectedPatches);
      }
    } finally {
      const filled = collectedPatches.length;
      if (batchAbortRef.current === controller) {
        batchAbortRef.current = null;
      }
      setBatchProgress(null);
      if (!controller.signal.aborted) {
        showToast(`Đã tự động bổ sung phiên âm cho ${filled}/${targets.length} từ!`, 'success');
      }
    }
  };

  const handleSaveAndTestGemini = async () => {
    const cleanKey = effectiveGeminiDraft.trim().replace(/[^\x21-\x7E]/g, '');
    setGeminiDraft(cleanKey);
    updateCloudSync({ geminiApiKey: cleanKey });
    setTestingGemini(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (cleanKey) headers['x-gemini-key'] = cleanKey;
      const res = await fetch('/api/ai-coach', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: 'explain',
          word: 'resilient',
          meaning: 'kiên cường',
          contextSentence: 'She stayed resilient through tough challenges.',
        }),
      });
      const data = (await res.json()) as { provider?: string };
      if (res.ok && data.provider === 'gemini') {
        setGeminiStatus('ok');
        showToast(
          cleanKey
            ? 'Đã lưu khóa Gemini cá nhân và kết nối thành công!'
            : 'Cô My đang kết nối ổn định với hệ thống!',
          'success'
        );
      } else {
        setGeminiStatus('fallback');
        showToast('Chưa kết nối được với Gemini. Hãy kiểm tra lại khóa vừa dán nhé.', 'error');
      }
    } catch {
      setGeminiStatus('fallback');
      showToast('Không thể kiểm tra kết nối lúc này. Bạn thử lại sau ít giây nhé.', 'error');
    } finally {
      setTestingGemini(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="progress-clean-view">
      <header className="pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
        <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold">Kết quả học</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text3)' }}>
          Toàn bộ tiến độ học tập của bạn được lưu tự động trên tài khoản.
        </p>
      </header>

      {/* 4 Clean Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-warm-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span>Sổ từ vựng</span>
            <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">{words.length}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            {masteredCount} từ đã nhớ vững
          </div>
        </div>

        <div className="bg-warm-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span>Đề đã luyện</span>
            <GraduationCap className="w-4 h-4" style={{ color: 'var(--teal-text)' }} />
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">{examHistory.length}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            {quizStats.totalQuestions
              ? `Trắc nghiệm đúng ${Math.round((quizStats.totalCorrect / quizStats.totalQuestions) * 100)}%`
              : 'Chưa có bài trắc nghiệm'}
          </div>
        </div>

        <div className="bg-warm-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span>Nghe chép video</span>
            <Headphones className="w-4 h-4" style={{ color: 'var(--green-text)' }} />
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">{totalDictationSentences}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            câu đã hoàn thành
          </div>
        </div>

        <div className="bg-warm-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span>Chuỗi ngày học</span>
            <Flame className="w-4 h-4" style={{ color: 'var(--gold)' }} />
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">
            {effectiveStreakCount} ngày
          </div>
          <div className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--text3)' }}>
            <Trophy className="w-3 h-3" style={{ color: 'var(--gold)' }} />
            Bảo vệ chuỗi: {streak.freezes ?? 1} ngày
          </div>
        </div>
      </div>

      {/* Placement Profile Card */}
      <div
        data-testid="progress-placement-card"
        className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Target className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            <h2 className="text-sm font-semibold">Đánh giá trình độ đầu vào &amp; Mục tiêu</h2>
            {placementProfile && (
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {placementProfile.estimatedCefr} · {placementProfile.score}/{placementProfile.total}
              </span>
            )}
          </div>
          {placementProfile ? (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              {placementProfile.estimatedBandLabel} — Nghe {placementProfile.listeningCorrect}/{placementProfile.listeningTotal}, Từ vựng {placementProfile.vocabCorrect}/{placementProfile.vocabTotal}, Ngữ pháp {placementProfile.grammarCorrect}/{placementProfile.grammarTotal}. Lộ trình đang chọn:{' '}
              <strong style={{ color: 'var(--text)' }}>
                {STUDY_GOAL_TRACK_MAP[studyGoalTrack]?.title || 'TOEIC 550+'}
              </strong>
              .
            </p>
          ) : (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              Bạn chưa làm bài kiểm tra đầu vào 3 phút. Làm nhanh 10 câu để biết chính xác mức điểm hiện tại ở 3 mảng Nghe – Từ vựng – Ngữ pháp.
            </p>
          )}
        </div>
        <button
          type="button"
          data-testid="progress-retake-placement-btn"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest: true } })
              );
            }
          }}
          className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer shrink-0 hover:opacity-85"
          style={{
            backgroundColor: placementProfile ? 'var(--bg)' : 'var(--accent)',
            borderColor: placementProfile ? 'var(--border2)' : 'var(--accent)',
            color: placementProfile ? 'var(--text)' : '#fff',
          }}
        >
          {placementProfile ? 'Đo lại trình độ (3 phút)' : 'Làm bài test 3 phút'}
        </button>
      </div>

      {/* Daily Goal Setting */}
      <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
            <Target className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Mục tiêu mỗi ngày ({todayCount} / {dailyGoal} lượt · {goalPct}%)
          </h2>
          <p className="text-xs" style={{ color: 'var(--text3)' }}>
            Mỗi câu nghe chép, thẻ từ đã ôn hoặc bài trắc nghiệm đều được tính vào mục tiêu hằng ngày.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {[10, 15, 25, 40].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setDailyGoal(g)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors"
              style={{
                backgroundColor: dailyGoal === g ? 'var(--accent)' : 'var(--bg)',
                borderColor: dailyGoal === g ? 'var(--accent)' : 'var(--border)',
                color: dailyGoal === g ? '#fff' : 'var(--text2)',
              }}
            >
              {g} lượt
            </button>
          ))}
        </div>
      </div>

      {/* Activity Heatmap */}
      <div className="bg-warm-card rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">Lịch học 20 tuần gần nhất</h2>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text3)' }}>
            <span>Ít</span>
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--bg3)' }} title="0 lượt" />
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--border2)' }} title="1–2 lượt" />
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--gold)' }} title="3–7 lượt" />
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--accent)' }} title="8+ lượt" />
            <span>Nhiều</span>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-start gap-2 min-w-max">
            <div
              className="grid grid-rows-7 gap-1 sm:gap-1.5 text-[10px] leading-none pt-0.5 select-none"
              style={{ color: 'var(--text3)' }}
              aria-hidden="true"
            >
              <span className="h-3.5 sm:h-4 flex items-center">T2</span>
              <span className="h-3.5 sm:h-4" />
              <span className="h-3.5 sm:h-4 flex items-center">T4</span>
              <span className="h-3.5 sm:h-4" />
              <span className="h-3.5 sm:h-4 flex items-center">T6</span>
              <span className="h-3.5 sm:h-4" />
              <span className="h-3.5 sm:h-4 flex items-center">CN</span>
            </div>
            <div
              className="grid grid-flow-col grid-rows-7 gap-1 sm:gap-1.5 w-max"
              role="img"
              aria-label="Lịch học 20 tuần gần nhất"
            >
              {heatmapDays.map((d) => {
                let bg = 'var(--bg3)';
                if (d.count >= 8) bg = 'var(--accent)';
                else if (d.count >= 3) bg = 'var(--gold)';
                else if (d.count >= 1) bg = 'var(--border2)';
                else if (d.frozen) bg = 'var(--blue)';
                return (
                  <div
                    key={d.key}
                    title={
                      d.frozen && d.count === 0
                        ? `${d.key}: Đã được giữ chuỗi`
                        : `${d.key}: ${d.count} lượt học`
                    }
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] transition-transform hover:scale-125"
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Breakdown Grid: Level & Part of Speech */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-warm-card rounded-2xl p-5 space-y-3.5">
          <h2 className="font-semibold text-sm">Phân bổ từ theo mức độ</h2>
          {(
            [
              { key: 'easy', label: 'Cơ bản', color: 'var(--green-text)' },
              { key: 'medium', label: 'Trung cấp', color: 'var(--gold)' },
              { key: 'hard', label: 'Nâng cao', color: 'var(--red-text)' },
            ] as const
          ).map((row) => {
            const val = levelStats[row.key];
            const pct = words.length ? Math.round((val / words.length) * 100) : 0;
            return (
              <div key={row.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span style={{ color: 'var(--text2)' }}>{row.label}</span>
                  <span className="tabular-nums" style={{ color: 'var(--text3)' }}>
                    {val} từ ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-warm-card rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-sm">Phân bổ theo loại từ</h2>
          {(Object.keys(POS_LABELS) as WordType[]).map((pos) => {
            const val = posStats[pos];
            const pct = words.length ? Math.round((val / words.length) * 100) : 0;
            return (
              <div key={pos} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span style={{ color: 'var(--text2)' }}>{POS_LABELS[pos]}</span>
                  <span className="tabular-nums" style={{ color: 'var(--text3)' }}>
                    {val} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Difficult Words */}
      {difficultWords.length > 0 && (
        <div className="bg-warm-card rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" style={{ color: 'var(--red-text)' }} />
            Từ hay quên cần ôn thêm ({difficultWords.length})
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--bg3)' }}>
            {difficultWords.map((w) => (
              <div
                key={w.id}
                className="py-2.5 flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--bg3)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-serif-display font-semibold text-sm">{w.word}</span>
                    {w.phonetic && (
                      <span className="text-xs italic" style={{ color: 'var(--text3)' }}>
                        {w.phonetic}
                      </span>
                    )}
                  </div>
                  <p className="text-xs truncate" style={{ color: 'var(--text2)' }}>
                    {w.meaning}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
                    Gặp {w.seen} lần
                  </span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(w.word)}
                    aria-label={`Nghe phát âm ${w.word}`}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Optional Auto-Fill Phonetics (only shown when missing words exist) */}
      {missingPhoneticWords.length > 0 && (
        <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
              <Wand2 className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Bổ sung phiên âm còn thiếu
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Hiện có {missingPhoneticWords.length} từ trong sổ chưa có cách đọc phiên âm.
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(batchProgress)}
            onClick={handleBatchAutoPhonetic}
            className="self-start sm:self-auto px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {batchProgress ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Đang điền {batchProgress.done}/{batchProgress.total}...
              </>
            ) : (
              <>
                <Wand2 className="w-3.5 h-3.5" />
                Điền phiên âm tự động
              </>
            )}
          </button>
        </div>
      )}

      {/* Clean Gemini API Key Card (ONLY allowed technical connection for learners) */}
      <div className="bg-warm-card rounded-2xl p-5 space-y-3.5" data-testid="gemini-key-card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Khóa Gemini cá nhân (Tùy chọn)
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
              Mặc định Cô My đã sẵn sàng hoạt động. Nếu bạn muốn dùng khóa Gemini miễn phí của riêng mình, dán vào ô dưới đây rồi bấm lưu.
            </p>
          </div>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold hover:underline shrink-0"
            style={{ color: 'var(--teal-text)' }}
          >
            Lấy khóa miễn phí
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <input
              type={showGeminiKey ? 'text' : 'password'}
              value={effectiveGeminiDraft}
              onChange={(e) => setGeminiDraft(e.target.value)}
              placeholder="Để trống để dùng mặc định, hoặc dán khóa AIza..."
              className="w-full h-10 rounded-xl pl-3 pr-9 text-xs border outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="button"
              onClick={() => setShowGeminiKey((v) => !v)}
              aria-label={showGeminiKey ? 'Ẩn khóa' : 'Hiện khóa'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 opacity-70 hover:opacity-100 cursor-pointer"
              style={{ color: 'var(--text2)' }}
            >
              {showGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <button
            type="button"
            disabled={testingGemini}
            onClick={() => void handleSaveAndTestGemini()}
            className="h-10 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {testingGemini ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : geminiStatus === 'ok' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : null}
            {geminiStatus === 'ok' ? 'Đã kết nối' : 'Lưu & kiểm tra'}
          </button>
        </div>
      </div>

      {/* Secondary Account Actions: Onboarding + Reset Progress */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-warm-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-sm">Lộ trình học khởi đầu</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Chọn lại mục tiêu ngày và bộ từ vựng gợi ý ban đầu.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('wordnest:open-onboarding'))}
            className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border2)', color: 'var(--text)', backgroundColor: 'var(--bg)' }}
          >
            Thiết lập lại
          </button>
        </div>

        <div className="bg-warm-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-sm">Đặt lại tiến độ học</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Xóa điểm số và chuỗi ngày, vẫn giữ nguyên sổ từ của bạn.
            </p>
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  resetLearningProgress();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--red)' }}
              >
                Xác nhận
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              style={{ borderColor: 'var(--red)', color: 'var(--red-text)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
