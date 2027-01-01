'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  GraduationCap,
  Layers,
  Lock,
  RotateCcw,
  Shuffle,
  ShoppingBasket,
  Sparkles,
  Timer,
} from 'lucide-react';
import { loadExamDraft } from '@/lib/exam-draft-storage';
import {
  ACTIVE_JOURNEY_PRACTICE_STAGE_KEY,
  clearPendingBuilderPreset,
  loadReturnToDraftExam,
  peekPendingBuilderPreset,
  type BuilderPracticePreset,
} from '@/lib/knowledge-links';
import { getPlanEntitlements } from '@/lib/plan-entitlements';
import {
  clearSeenBankHistory,
  loadSeenBankHistory,
  recordSeenBankQuestionIds,
  type SeenBankHistory,
} from '@/lib/custom-bank-history';
import {
  CUSTOM_BANK_STATS,
  CUSTOM_QUESTION_FORMATS,
  FREE_CUSTOM_BUILDER_MAX_QUESTIONS,
  GRAMMAR_PATTERNS,
  resolveMistakeBankMeta,
  VOCAB_TOPICS,
  type CustomQuestionFormat,
  type GrammarPatternId,
  type VocabTopicId,
} from '@/lib/custom-question-bank-meta';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { AiExamTargetLevel, ExamPaper } from '@/types/exam';

interface CustomExamBuilderPanelProps {
  onStartExam: (exam: ExamPaper, mode: 'tutor' | 'mock') => void;
  onOpenWarmup: (exam: ExamPaper) => void;
  onResumeDraftExam?: (examId: string, mode: 'tutor' | 'mock', questionId?: string) => void;
}

const QUESTION_COUNTS = [10, 15, 20, 30] as const;

export function CustomExamBuilderPanel({
  onStartExam,
  onOpenWarmup,
  onResumeDraftExam,
}: CustomExamBuilderPanelProps) {
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const showToast = useWordNestStore((s) => s.showToast);

  const planSpec = getPlanEntitlements(activePlanTier);
  const unlimitedBuilder = planSpec.unlimitedCustomBuilder;

  const [initialPreset] = useState<BuilderPracticePreset | null>(() => peekPendingBuilderPreset());
  useEffect(() => {
    clearPendingBuilderPreset();
  }, []);
  const [activePresetLabel, setActivePresetLabel] = useState<string | null>(
    initialPreset?.reasonLabelVi || null
  );
  const [journeyStageId] = useState<string | null>(initialPreset?.journeyStageId || null);
  const [returnDraft] = useState(() => {
    const ctx = loadReturnToDraftExam();
    if (!ctx) return null;
    const saved = loadExamDraft(ctx.examId);
    if (!saved) return null;
    return { ctx, saved };
  });
  const [builderMode, setBuilderMode] = useState<'market' | 'random'>(
    initialPreset?.mode || 'market'
  );
  const [selectedTopics, setSelectedTopics] = useState<VocabTopicId[]>(
    initialPreset?.topics !== undefined ? initialPreset.topics : ['dining_food', 'construction_tech']
  );
  const [selectedGrammars, setSelectedGrammars] = useState<GrammarPatternId[]>(
    initialPreset?.grammars !== undefined ? initialPreset.grammars : ['tenses', 'word_form']
  );
  const [levelFilter, setLevelFilter] = useState<'all' | AiExamTargetLevel>(
    initialPreset?.levelFilter || 'all'
  );
  const [formatFilter, setFormatFilter] = useState<'all' | CustomQuestionFormat>(
    initialPreset?.formatFilter || 'all'
  );
  const [questionCount, setQuestionCount] = useState<number>(initialPreset?.questionCount || 15);
  const [seed, setSeed] = useState<number>(20270130);
  const [seenHistory, setSeenHistory] = useState<SeenBankHistory>(() => loadSeenBankHistory());
  const [assembling, setAssembling] = useState(false);
  const effectiveQuestionCount = unlimitedBuilder
    ? questionCount
    : Math.min(questionCount, FREE_CUSTOM_BUILDER_MAX_QUESTIONS);

  const mistakeMatches = useMemo(() => resolveMistakeBankMeta(examMistakes), [examMistakes]);

  const topicCounts = CUSTOM_BANK_STATS.topicCounts;
  const grammarCounts = CUSTOM_BANK_STATS.grammarCounts;
  const formatCounts = CUSTOM_BANK_STATS.formatCounts;

  const preview = useMemo(
    () => ({
      totalSelected: effectiveQuestionCount,
      unseenCount: Math.max(0, Math.min(effectiveQuestionCount, CUSTOM_BANK_STATS.total - seenHistory.recentIds.length)),
      vocabCount: Math.min(effectiveQuestionCount, 24),
      structureCount: builderMode === 'random' ? GRAMMAR_PATTERNS.length : Math.max(1, selectedGrammars.length),
      hasExplicitFilter: selectedTopics.length > 0 || selectedGrammars.length > 0,
    }),
    [
      builderMode,
      effectiveQuestionCount,
      seenHistory.recentIds.length,
      selectedGrammars.length,
      selectedTopics.length,
    ]
  );

  const toggleTopic = (id: VocabTopicId) => {
    setSelectedTopics((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleGrammar = (id: GrammarPatternId) => {
    setSelectedGrammars((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const requestAssembledPaper = async (
    examMode: 'tutor' | 'mock'
  ): Promise<{ paper: ExamPaper; usedBankIds: string[] } | null> => {
    setAssembling(true);
    try {
      const res = await fetch('/api/custom-exam/assemble', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'assemble',
          examMode,
          config: {
            mode: builderMode,
            topics: selectedTopics,
            grammars: selectedGrammars,
            levelFilter,
            formatFilter,
            questionCount: effectiveQuestionCount,
            seed,
            excludeIds: seenHistory.recentIds,
            priorityIds: mistakeMatches.directBankIds,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.paper) {
        showToast(data?.error || 'Không thể lắp đề từ máy chủ lúc này.', 'error');
        return null;
      }
      return {
        paper: data.paper as ExamPaper,
        usedBankIds: Array.isArray(data.usedBankIds) ? data.usedBankIds : [],
      };
    } catch {
      showToast('Không thể kết nối máy chủ lắp đề. Kiểm tra kết nối mạng nhé!', 'error');
      return null;
    } finally {
      setAssembling(false);
    }
  };

  const handleLaunchBuiltExam = async (mode: 'tutor' | 'mock') => {
    if (assembling) return;
    const built = await requestAssembledPaper(mode);
    if (!built) return;
    if (typeof window !== 'undefined') {
      try {
        if (journeyStageId) {
          window.sessionStorage.setItem(ACTIVE_JOURNEY_PRACTICE_STAGE_KEY, journeyStageId);
        } else {
          window.sessionStorage.removeItem(ACTIVE_JOURNEY_PRACTICE_STAGE_KEY);
        }
      } catch {
        // ignore storage restrictions
      }
    }
    const updated = recordSeenBankQuestionIds(built.usedBankIds);
    setSeenHistory(updated);
    setSeed((s) => s + 137);
    onStartExam(built.paper, mode);
  };

  const handleOpenWarmup = async () => {
    if (assembling) return;
    const built = await requestAssembledPaper('tutor');
    if (built) onOpenWarmup(built.paper);
  };

  const handleLaunchMistakeDrill = async () => {
    if (assembling) return;
    if (examMistakes.length === 0) {
      showToast('Bạn chưa có lỗi sai nào trong Sổ lỗi. Làm thử 1 đề trước nhé!', 'default');
      return;
    }
    setAssembling(true);
    try {
      const res = await fetch('/api/custom-exam/assemble', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'mistake_drill',
          examMode: 'tutor',
          mistakes: examMistakes,
          maxQuestions: unlimitedBuilder ? 20 : FREE_CUSTOM_BUILDER_MAX_QUESTIONS,
          seed,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.paper) {
        showToast(data?.error || 'Không thể tạo đề ôn lỗi sai lúc này.', 'error');
        return;
      }
      onStartExam(data.paper as ExamPaper, 'tutor');
    } catch {
      showToast('Không thể kết nối máy chủ lắp đề. Kiểm tra kết nối mạng nhé!', 'error');
    } finally {
      setAssembling(false);
    }
  };

  const handleResetSeenHistory = () => {
    const cleared = clearSeenBankHistory();
    setSeenHistory(cleared);
    setSeed((s) => s + 97);
    showToast(
      `Đã làm mới danh sách câu đã luyện — toàn bộ ${CUSTOM_BANK_STATS.total} câu sẵn sàng trở lại!`,
      'default'
    );
  };

  return (
    <div className="space-y-4" data-testid="custom-exam-builder">
      {/* Contextual Linked-Practice Banner (when arriving from Roadmap Week or a Wrong Question) */}
      {activePresetLabel && (
        <div
          data-testid="builder-contextual-preset-banner"
          className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
          }}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--accent-text)' }}>
              Bài luyện đã chọn sẵn theo mạch học của bạn
            </div>
            <div className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
              {activePresetLabel}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {returnDraft && onResumeDraftExam && (
              <button
                type="button"
                data-testid="btn-builder-return-to-draft"
                onClick={() =>
                  onResumeDraftExam(
                    returnDraft.ctx.examId,
                    returnDraft.saved.mode,
                    returnDraft.ctx.questionId
                  )
                }
                className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--card)',
                  color: 'var(--accent-text)',
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>
                  Về đề đang làm ({returnDraft.saved.answeredCount}/{returnDraft.saved.totalQuestions})
                </span>
              </button>
            )}
            <button
              type="button"
              data-testid="btn-launch-contextual-preset"
              disabled={assembling}
              onClick={() => void handleLaunchBuiltExam('tutor')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Bắt đầu luyện ngay</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePresetLabel(null)}
              className="px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--border2)', backgroundColor: 'var(--card)', color: 'var(--text2)' }}
            >
              Tự chỉnh thêm
            </button>
          </div>
        </div>
      )}

      {/* Top 2-Mode Selector: Chọn chủ đề & ngữ pháp ↔ Trộn ngẫu nhiên */}
      <div
        className="rounded-2xl border p-3.5 sm:p-4 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <ShoppingBasket className="w-4.5 h-4.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <h2 className="font-serif-display text-base sm:text-lg font-bold truncate">
              Luyện tập theo chủ đề &amp; cấu trúc
            </h2>
            <span
              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full border"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
            >
              Bài luyện ngắn · Khác Đề chuẩn
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <span
              data-testid="bank-size-badge"
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              Kho {CUSTOM_BANK_STATS.total} câu luyện tập · Đã làm {seenHistory.recentIds.length}/{CUSTOM_BANK_STATS.total}
            </span>
            {seenHistory.recentIds.length > 0 && (
              <button
                type="button"
                data-testid="btn-reset-seen-bank"
                onClick={handleResetSeenHistory}
                className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--border)', color: 'var(--text3)', backgroundColor: 'var(--bg)' }}
                title="Đặt lại danh sách câu đã làm để trộn lại từ đầu"
              >
                <RotateCcw className="w-3 h-3" />
                Làm mới
              </button>
            )}
          </div>
        </div>

        {/* Compact Segmented Mode Switcher (saves vertical space on Mobile so Step 1 sits above the fold!) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="builder-mode-market"
            onClick={() => setBuilderMode('market')}
            className="p-2.5 sm:p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5"
            style={{
              backgroundColor: builderMode === 'market' ? 'var(--accent-soft)' : 'var(--bg)',
              borderColor: builderMode === 'market' ? 'var(--accent)' : 'var(--border)',
            }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: builderMode === 'market' ? 'var(--accent)' : 'var(--card)',
                color: builderMode === 'market' ? '#fff' : 'var(--accent-text)',
              }}
            >
              <ShoppingBasket className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold leading-tight" style={{ color: 'var(--text)' }}>
                Chọn chủ đề &amp; ngữ pháp
              </div>
              <p className="hidden sm:block text-[11px] truncate mt-0.5" style={{ color: 'var(--text2)' }}>
                Tick đúng chủ đề từ vựng và cấu trúc muốn rèn
              </p>
            </div>
          </button>

          <button
            type="button"
            data-testid="builder-mode-random"
            onClick={() => setBuilderMode('random')}
            className="p-2.5 sm:p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5"
            style={{
              backgroundColor: builderMode === 'random' ? 'var(--accent-soft)' : 'var(--bg)',
              borderColor: builderMode === 'random' ? 'var(--accent)' : 'var(--border)',
            }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: builderMode === 'random' ? 'var(--accent)' : 'var(--card)',
                color: builderMode === 'random' ? '#fff' : 'var(--accent-text)',
              }}
            >
              <Shuffle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold leading-tight" style={{ color: 'var(--text)' }}>
                Trộn ngẫu nhiên
              </div>
              <p className="hidden sm:block text-[11px] truncate mt-0.5" style={{ color: 'var(--text2)' }}>
                Trộn đều 6 chủ đề &amp; 5 dạng bẫy như thi thật
              </p>
            </div>
          </button>
        </div>

        {/* Compact One-Click Mistake Drill Strip */}
        <div
          data-testid="builder-mistake-drill-card"
          className="rounded-xl border px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
          style={{
            backgroundColor: examMistakes.length > 0 ? 'rgba(217, 119, 6, 0.08)' : 'var(--bg)',
            borderColor: examMistakes.length > 0 ? 'rgba(217, 119, 6, 0.35)' : 'var(--border)',
          }}
        >
          <div className="min-w-0 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <span className="text-xs font-medium truncate" style={{ color: 'var(--text)' }}>
              {examMistakes.length > 0
                ? `Gom ${examMistakes.length} câu từng sai để luyện lại nhanh`
                : 'Làm xong 1 đề để tự gom các câu hay sai vào đây'}
            </span>
          </div>
          <button
            type="button"
            data-testid="btn-builder-mistake-drill"
            disabled={examMistakes.length === 0}
            onClick={handleLaunchMistakeDrill}
            className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: examMistakes.length > 0 ? 'var(--card)' : 'var(--bg)',
              borderColor: examMistakes.length > 0 ? 'var(--accent)' : 'var(--border)',
              color: examMistakes.length > 0 ? 'var(--accent-text)' : 'var(--text3)',
            }}
          >
            <RotateCcw className="w-3 h-3" />
            {examMistakes.length > 0 ? 'Luyện lỗi sai' : 'Chưa có lỗi'}
          </button>
        </div>
      </div>

      {/* Market Pickers (Visible when mode === 'market') */}
      {builderMode === 'market' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Vocabulary Topics Picker */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                1. Chọn Chủ đề Từ vựng ({selectedTopics.length}/{VOCAB_TOPICS.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setSelectedTopics(
                    selectedTopics.length === VOCAB_TOPICS.length
                      ? []
                      : VOCAB_TOPICS.map((t) => t.id)
                  )
                }
                className="text-[11px] font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                {selectedTopics.length === VOCAB_TOPICS.length ? 'Bỏ chọn hết' : 'Chọn tất cả'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {VOCAB_TOPICS.map((topic) => {
                const checked = selectedTopics.includes(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    data-testid={`topic-chip-${topic.id}`}
                    onClick={() => toggleTopic(topic.id)}
                    aria-pressed={checked}
                    className="p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1"
                    style={{
                      backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: checked ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold leading-snug" style={{ color: 'var(--text)' }}>
                        {topic.label}
                      </span>
                      <span
                        className="w-4 h-4 rounded flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: checked ? 'var(--accent)' : 'var(--card)',
                          borderColor: checked ? 'var(--accent)' : 'var(--border)',
                          color: '#fff',
                        }}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className="text-[10.5px] leading-snug" style={{ color: 'var(--text3)' }}>
                      {topic.sampleWords.slice(0, 3).join(' · ')} ({topicCounts[topic.id] || 0} câu)
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grammar Structures Picker */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Layers className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                2. Chọn Cấu trúc câu &amp; Ngữ pháp ({selectedGrammars.length}/{GRAMMAR_PATTERNS.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setSelectedGrammars(
                    selectedGrammars.length === GRAMMAR_PATTERNS.length
                      ? []
                      : GRAMMAR_PATTERNS.map((g) => g.id)
                  )
                }
                className="text-[11px] font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                {selectedGrammars.length === GRAMMAR_PATTERNS.length ? 'Bỏ chọn hết' : 'Chọn tất cả'}
              </button>
            </div>

            <div className="space-y-2">
              {GRAMMAR_PATTERNS.map((gp) => {
                const checked = selectedGrammars.includes(gp.id);
                return (
                  <button
                    key={gp.id}
                    type="button"
                    data-testid={`grammar-chip-${gp.id}`}
                    onClick={() => toggleGrammar(gp.id)}
                    aria-pressed={checked}
                    className="w-full p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: checked ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                        {gp.label}{' '}
                        <span className="font-normal text-[10.5px]" style={{ color: 'var(--text3)' }}>
                          ({grammarCounts[gp.id] || 0} câu)
                        </span>
                      </div>
                      <p className="text-[10.5px] truncate" style={{ color: 'var(--text2)' }}>
                        {gp.formula}
                      </p>
                    </div>
                    <span
                      className="w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5 border"
                      style={{
                        backgroundColor: checked ? 'var(--accent)' : 'var(--card)',
                        borderColor: checked ? 'var(--accent)' : 'var(--border)',
                        color: '#fff',
                      }}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className="rounded-xl px-3 py-2 text-[11px] flex items-start gap-2"
              style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)', color: 'var(--text2)' }}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Bẫy đề thi thật (Mặc định bật):</strong> Mỗi câu đều gài sẵn bẫy từ loại, bẫy đồng âm, bẫy liên từ/giới từ &amp; bẫy bị động giống hệt bài thi thật.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls + Live Assembled Preview + Launch Buttons */}
      <div
        className="rounded-2xl border p-4 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Question Count */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold mr-1" style={{ color: 'var(--text2)' }}>
              Số câu:
            </span>
            {QUESTION_COUNTS.map((cnt) => {
              const lockedForFree = !unlimitedBuilder && cnt > FREE_CUSTOM_BUILDER_MAX_QUESTIONS;
              const active = effectiveQuestionCount === cnt && !lockedForFree;
              return (
                <button
                  key={cnt}
                  type="button"
                  data-testid={`builder-count-${cnt}`}
                  onClick={() => {
                    if (lockedForFree) {
                      showToast(
                        `Gói Trải Nghiệm tự lắp tối đa ${FREE_CUSTOM_BUILDER_MAX_QUESTIONS} câu/lần. Nâng cấp gói Tự Học (149k/năm) để mở bộ 20–30 câu không giới hạn!`,
                        'error'
                      );
                      return;
                    }
                    setQuestionCount(cnt);
                  }}
                  title={
                    lockedForFree
                      ? 'Mở khóa bộ 20–30 câu từ gói Tự Học (149k/năm)'
                      : `Lắp bộ đề ${cnt} câu`
                  }
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer inline-flex items-center gap-1"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? '#fff' : lockedForFree ? 'var(--text3)' : 'var(--text2)',
                    opacity: lockedForFree ? 0.72 : 1,
                  }}
                >
                  {lockedForFree && <Lock className="w-3 h-3 shrink-0" />}
                  {cnt} câu
                </button>
              );
            })}
          </div>

          {/* Format Filter (Part 5 / Part 6 / Mini-Listening) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold mr-1" style={{ color: 'var(--text2)' }}>
              Dạng bài:
            </span>
            {CUSTOM_QUESTION_FORMATS.map((fmt) => {
              const active = formatFilter === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  data-testid={`format-chip-${fmt.id}`}
                  onClick={() => setFormatFilter(fmt.id)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  {fmt.shortLabel} ({formatCounts[fmt.id] || 0})
                </button>
              );
            })}
          </div>

          {/* Difficulty Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold mr-1" style={{ color: 'var(--text2)' }}>
              Độ khó:
            </span>
            {(
              [
                { id: 'all', label: 'Trộn mọi mức' },
                { id: '450-550', label: '450–550' },
                { id: '600-700', label: '600–700' },
                { id: '750-850', label: '750–850' },
                { id: '850-990', label: '850–990' },
              ] as const
            ).map((lv) => {
              const active = levelFilter === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => setLevelFilter(lv.id)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  {lv.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setSeed((s) => s + 137)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Xáo trộn lại bộ câu hỏi mới"
            >
              <Shuffle className="w-3 h-3" />
              Đổi đề khác
            </button>
          </div>
        </div>

        {/* Live Summary Strip */}
        <div
          className="rounded-xl border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="space-y-1">
            <div className="text-xs font-bold flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--text)' }}>
              <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
              Bộ đề sẵn sàng: {preview.totalSelected} câu ({preview.unseenCount} câu mới tinh) ·{' '}
              {preview.vocabCount} từ vựng lõi · {preview.structureCount} dạng cấu trúc &amp; bẫy
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              {builderMode === 'random'
                ? `Đã tự động ưu tiên câu chưa từng làm & câu cần củng cố từ kho ${CUSTOM_BANK_STATS.total} câu chuẩn WordNest.`
                : !preview.hasExplicitFilter
                  ? `Bạn chưa tick chủ đề hoặc ngữ pháp cụ thể — bấm "Vào làm bài ngay" sẽ trộn tổng hợp từ kho ${CUSTOM_BANK_STATS.total} câu.`
                  : `Ưu tiên lọc đúng chủ đề & ngữ pháp bạn đã chọn từ kho ${CUSTOM_BANK_STATS.total} câu (tự bổ sung câu liên quan nếu giỏ lọc ít hơn ${preview.totalSelected} câu).`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              data-testid="btn-builder-warmup"
              disabled={assembling}
              onClick={() => void handleOpenWarmup()}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Ôn từ vựng trước
            </button>
            <button
              type="button"
              data-testid="btn-builder-start-mock"
              disabled={assembling}
              onClick={() => void handleLaunchBuiltExam('mock')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <Timer className="w-3.5 h-3.5" />
              Thi thử
            </button>
            <button
              type="button"
              data-testid="btn-builder-start-tutor"
              disabled={assembling}
              onClick={() => void handleLaunchBuiltExam('tutor')}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Vào làm bài ngay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
