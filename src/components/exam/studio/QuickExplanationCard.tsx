'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Highlighter,
  Lightbulb,
  Lock,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { AI_GENERATED_EXAM_SPECS } from '@/lib/ai-generated-exams-meta';
import { PENDING_CHAT_REF_STORAGE_KEY } from '@/lib/chat-types';
import { isQuestionAnswerCorrect } from '@/lib/exam-catalog';
import {
  getStaticQuestionExplanation,
  type StaticExplanationVocabItem,
} from '@/lib/exam-static-explanations';
import {
  inferPracticePresetFromQuestion,
  type BuilderPracticePreset,
} from '@/lib/knowledge-links';
import { canViewStaticExplanation, type EffectivePlanTier } from '@/lib/plan-entitlements';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { ActiveTheoryCard, AiExamTargetLevel, ExamMode, ExamQuestion } from '@/types/exam';
import { FsrsQuickSaveChip } from './FsrsQuickSaveChip';

interface QuickExplanationCardProps {
  examId: string;
  targetLevel?: AiExamTargetLevel;
  question: ExamQuestion;
  questionOrder: number;
  userChoice: string;
  mode: ExamMode;
  activePlanTier: EffectivePlanTier;
  isCustomExam: boolean;
  staticExplRevision: number;
  thinking: boolean;
  hasStartedTutorChat?: boolean;
  onAskCoMy: (question: ExamQuestion, userChoice: string) => void;
  onQuickAskPrompt?: (promptText: string) => void;
  onOpenUpgrade?: () => void;
  onHighlightEvidence?: (quote: string, questionNumber: number) => void;
  onPracticeSimilar?: (preset: BuilderPracticePreset) => void;
}

const WORKPLACE_CONTEXT_RE =
  /\b(proposal|budget|report|contract|document|policy|application|schedule|committee|department|client|invoice|order|agreement|meeting|memo|employee|manager|project|quarterly|annual|audit|form|draft)\b/i;

function pickContextualShortMeaning(
  item: StaticExplanationVocabItem,
  contextText: string
): string {
  const parts = item.meaning
    .split(/[,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return item.meaning.trim();
  const isWorkplace = WORKPLACE_CONTEXT_RE.test(contextText);
  if (isWorkplace) {
    const workplaceSense = parts.find(
      (p) =>
        !/^(ôn tập|học bài|bài học|bài kiểm tra)$/i.test(p) &&
        /(xem lại|xem xét|rà soát|duyệt|kiểm tra|đánh giá|báo cáo|hợp đồng|phòng|ban|bộ phận|đề xuất|ngân sách|lịch|khách|nhân sự|công ty)/i.test(
          p
        )
    );
    if (workplaceSense) return workplaceSense;
    if (/^(ôn tập)$/i.test(parts[0]) && parts[1]) return parts[1];
  }
  return parts[0];
}

export const QuickExplanationCard = React.memo(function QuickExplanationCard({
  examId,
  targetLevel,
  question,
  questionOrder,
  userChoice,
  mode,
  activePlanTier,
  isCustomExam,
  staticExplRevision,
  thinking,
  hasStartedTutorChat = false,
  onAskCoMy,
  onQuickAskPrompt,
  onOpenUpgrade,
  onHighlightEvidence,
  onPracticeSimilar,
}: QuickExplanationCardProps) {
  const words = useWordNestStore((s) => s.words);
  const addWord = useWordNestStore((s) => s.addWord);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const showToast = useWordNestStore((s) => s.showToast);
  const [savedLocal, setSavedLocal] = useState<Record<string, boolean>>({});
  const [manualExpandedByQ, setManualExpandedByQ] = useState<Record<string, boolean>>({});

  const existingWordSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  const trimmedChoice = userChoice.trim();
  const showTier1 = mode === 'review' || Boolean(trimmedChoice);

  const explGate = canViewStaticExplanation(activePlanTier, questionOrder, {
    isCustomExam,
  });
  const staticExpl =
    showTier1 && explGate.allowed ? getStaticQuestionExplanation(examId, question) : null;

  const evidenceQuote = staticExpl?.evidenceQuote?.trim() || '';
  useEffect(() => {
    if (!showTier1 || !explGate.allowed || !evidenceQuote || !onHighlightEvidence) return;
    if (evidenceQuote.length < 8) return;
    onHighlightEvidence(evidenceQuote, question.number);
  }, [showTier1, explGate.allowed, evidenceQuote, question.number, onHighlightEvidence]);

  if (!showTier1) return null;

  const hasKey = question.hasAnswerKey !== false && Boolean((question.correctAnswer || '').trim());
  const isCorrectChoice = hasKey && isQuestionAnswerCorrect(question, trimmedChoice);
  const canRevealAnswerBadge = hasKey && (explGate.allowed || mode === 'review');

  const contextForVocab = `${staticExpl?.translationVi || ''} ${evidenceQuote} ${question.prompt || ''}`;

  const handleSaveVocab = (item: StaticExplanationVocabItem) => {
    const key = item.word.trim().toLowerCase();
    if (!key || existingWordSet.has(key) || savedLocal[key]) return;
    const folder = createFolder('TOEIC · Từ vựng phòng thi');
    const rawType = (item.type || 'noun').toLowerCase();
    const validType =
      rawType === 'verb' || rawType === 'adj' || rawType === 'adv' || rawType === 'phrase'
        ? rawType
        : 'noun';
    const contextualShort = pickContextualShortMeaning(item, contextForVocab);
    const savedMeaning =
      contextualShort && !item.meaning.toLowerCase().startsWith(contextualShort.toLowerCase())
        ? `${contextualShort} (${item.meaning})`
        : item.meaning;
    const res = addWord({
      word: item.word,
      phonetic: item.phonetic || '',
      meaning: savedMeaning,
      example: evidenceQuote || question.prompt || '',
      type: validType,
      level: 'medium',
      folderIds: folder ? [folder.id] : undefined,
    });
    if (!res.ok) return;
    setSavedLocal((prev) => ({ ...prev, [key]: true }));
    showToast(`Đã lưu "${item.word}" vào Sổ từ ôn tập!`, 'success');
  };

  const isCollapsed = Boolean(hasStartedTutorChat && !manualExpandedByQ[question.id]);

  const handleBridgeAsk = (promptText: string, isPrimary = false) => {
    if (onQuickAskPrompt) {
      onQuickAskPrompt(promptText);
      return;
    }
    if (isPrimary) {
      onAskCoMy(question, trimmedChoice);
    }
  };

  // Contextual Deep-Dive Bridge (3 buttons adapted to learner's answer state)
  const bridgePrompts =
    hasKey && trimmedChoice && !isCorrectChoice
      ? {
          primaryLabel: `Sao (${trimmedChoice}) mình chọn lại sai?`,
          primaryPrompt: `Sao đáp án (${trimmedChoice}) mình chọn ở Câu ${question.number} lại sai? Giải thích dễ hiểu giúp mình nhé.`,
          secondary: [
            {
              label: 'Cho ví dụ đời thường dễ nhớ',
              prompt: `Cho mình 1 ví dụ đời thường dễ nhớ cho kiến thức ở Câu ${question.number} nhé!`,
            },
            {
              label: '⚡ Cho 1 câu tương tự thử lại',
              prompt: `Cho mình 1 câu hỏi thử nhanh tương tự Câu ${question.number} (kèm đáp án ẩn để mình tự chọn) nhé!`,
            },
          ],
        }
      : hasKey && trimmedChoice && isCorrectChoice
        ? {
            primaryLabel: 'Soi bẫy dễ mất điểm câu này',
            primaryPrompt: `Mình làm đúng Câu ${question.number} rồi, Cô My soi giúp mình bẫy dễ mất điểm ở dạng này nhé!`,
            secondary: [
              {
                label: 'Từ đồng nghĩa hay ra thi',
                prompt: `Liệt kê nhanh các từ đồng nghĩa / paraphrase hay ra thi TOEIC liên quan Câu ${question.number} giúp mình!`,
              },
              {
                label: '⚡ Thử 1 câu khó hơn',
                prompt: `Cho mình 1 câu thử nhanh khó hơn cùng dạng Câu ${question.number} (kèm 4 lựa chọn A–D) nhé!`,
              },
            ],
          }
        : {
            primaryLabel: 'Gợi ý nhanh cách loại trừ',
            primaryPrompt: `Gợi ý nhanh cách loại trừ đáp án nhiễu cho Câu ${question.number} giúp mình nhé!`,
            secondary: [
              {
                label: 'Dịch nhanh & soi dẫn chứng',
                prompt: `Dịch nhanh và chỉ rõ dẫn chứng trọng tâm của Câu ${question.number} giúp mình!`,
              },
            ],
          };

  if (isCollapsed) {
    return (
      <div
        data-testid="tier1-static-explanation-card"
        data-expl-rev={staticExplRevision}
        data-collapsed="true"
        className="rounded-xl border px-3 py-1.5 min-h-[44px] flex items-center justify-between gap-2 text-xs"
        style={{
          backgroundColor: 'var(--zone-tint)',
          borderColor: canRevealAnswerBadge
            ? isCorrectChoice
              ? 'var(--green-border)'
              : 'var(--red-border)'
            : 'var(--zone-border)',
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span
            className="text-[11px] font-bold shrink-0"
            style={{ color: 'var(--accent-text)' }}
          >
            Câu {question.number}
          </span>
          {canRevealAnswerBadge && (
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-md truncate"
              style={{
                backgroundColor: isCorrectChoice ? 'var(--green-soft)' : 'var(--red-soft)',
                color: isCorrectChoice ? 'var(--green-text)' : 'var(--red-text)',
              }}
            >
              {isCorrectChoice
                ? `✓ Đúng · (${question.correctAnswer})`
                : trimmedChoice
                  ? `✕ (${trimmedChoice}) → Đúng (${question.correctAnswer})`
                  : `Đáp án (${question.correctAnswer})`}
            </span>
          )}
        </div>
        <button
          type="button"
          data-testid="btn-tier1-expand-context"
          onClick={() =>
            setManualExpandedByQ((prev) => ({ ...prev, [question.id]: true }))
          }
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 min-h-[36px] sm:min-h-[30px] rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--zone-border)',
            color: 'var(--accent-text)',
          }}
        >
          <span>Xem lại 4 lớp</span>
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="tier1-static-explanation-card"
      data-expl-rev={staticExplRevision}
      data-collapsed="false"
      className="rounded-2xl border p-3.5 space-y-2.5 text-xs"
      style={{
        backgroundColor: 'var(--zone-tint)',
        borderColor: canRevealAnswerBadge
          ? isCorrectChoice
            ? 'var(--green-border)'
            : 'var(--red-border)'
          : 'var(--zone-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <CheckCircle2 className="w-3 h-3" />
            Lời giải · Câu {question.number}
          </span>
          {canRevealAnswerBadge && (
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-md"
              style={{
                backgroundColor: isCorrectChoice ? 'var(--green-soft)' : 'var(--red-soft)',
                color: isCorrectChoice ? 'var(--green-text)' : 'var(--red-text)',
              }}
            >
              {isCorrectChoice ? '✓ Đúng · ' : '✕ Sai · '}
              Đáp án: {question.correctAnswer}
              {trimmedChoice ? ` · Bạn chọn: ${trimmedChoice}` : ''}
            </span>
          )}
        </div>
        {hasStartedTutorChat && (
          <button
            type="button"
            data-testid="btn-tier1-collapse-context"
            onClick={() =>
              setManualExpandedByQ((prev) => ({ ...prev, [question.id]: false }))
            }
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <span>Thu gọn</span>
            <ChevronUp className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {!explGate.allowed ? (
        <div
          data-testid="free-explanation-gate"
          className="flex flex-col items-center justify-center p-3.5 text-center gap-2 rounded-xl border"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border2)',
          }}
        >
          <div
            className="inline-flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--accent-text)' }}
          >
            <Lock className="w-3.5 h-3.5" />
            Lời giải chi tiết từ câu {explGate.freePreviewLimit + 1}
          </div>
          <p className="text-[11px] leading-snug max-w-[280px]" style={{ color: 'var(--text2)' }}>
            Bạn vẫn làm &amp; chấm điểm đúng/sai trọn 100 câu miễn phí. Nâng cấp{' '}
            <strong>Tự Học (149k/năm)</strong> hoặc <strong>Gia Sư Pro</strong> để mở đủ
            200/200 câu giải thích &amp; bẫy đề.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {onOpenUpgrade ? (
              <button
                type="button"
                data-testid="btn-free-gate-open-checkout"
                onClick={onOpenUpgrade}
                className="px-3.5 py-2 rounded-lg text-[11px] font-semibold text-white hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Mở khóa ngay tại đây →
              </button>
            ) : (
              <Link
                href="/bang-gia"
                className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Xem gói nâng cấp →
              </Link>
            )}
            {onOpenUpgrade && (
              <Link
                href="/bang-gia"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10.5px] font-semibold underline hover:opacity-80"
                style={{ color: 'var(--text3)' }}
              >
                So sánh gói ↗
              </Link>
            )}
          </div>
        </div>
      ) : staticExpl ? (
        <div className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text)' }}>
          {/* Layer 1: Sentence / Mini-transcript summary */}
          {staticExpl.translationVi && (
            <div
              data-testid="tier1-translation"
              className="px-2.5 py-1.5 rounded-lg border text-[11px]"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              <strong style={{ color: 'var(--text)' }}>Ngữ cảnh &amp; Câu gốc:</strong>{' '}
              {staticExpl.translationVi}
            </div>
          )}

          {/* Layer 2: Why correct & paraphrase */}
          <p>{staticExpl.explanationVi}</p>

          {/* Evidence quote with 1-click highlight on exam paper */}
          {evidenceQuote && (
            <div
              data-testid="tier1-evidence-quote"
              className="px-2.5 py-1.5 rounded-lg border text-[11px] flex items-start justify-between gap-2"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderColor: 'var(--amber-border)',
                color: 'var(--text2)',
              }}
            >
              <span className="italic">
                <strong className="not-italic" style={{ color: 'var(--text)' }}>
                  Dẫn chứng:
                </strong>{' '}
                &ldquo;{evidenceQuote}&rdquo;
              </span>
              {onHighlightEvidence && (
                <button
                  type="button"
                  data-testid="btn-highlight-evidence-on-paper"
                  onClick={() => onHighlightEvidence(evidenceQuote, question.number)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--amber-border)',
                    color: 'var(--amber-text)',
                  }}
                >
                  <Highlighter className="w-3 h-3" />
                  Soi trên đề
                </button>
              )}
            </div>
          )}

          {/* Layer 3: Explicit distractor elimination (collapsible if generic boilerplate to reduce noise) */}
          {staticExpl.distractorAnalysisVi &&
            (/sai từ loại, cấu trúc hoặc không hợp nghĩa ngữ cảnh/i.test(
              staticExpl.distractorAnalysisVi
            ) ? (
              <details
                data-testid="tier1-distractors"
                className="px-2.5 py-1.5 rounded-lg border text-[11px]"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <summary className="cursor-pointer font-semibold select-none" style={{ color: 'var(--text2)' }}>
                  Xem ghi chú loại đáp án nhiễu
                </summary>
                <p className="mt-1">{staticExpl.distractorAnalysisVi}</p>
              </details>
            ) : (
              <div
                data-testid="tier1-distractors"
                className="px-2.5 py-1.5 rounded-lg border text-[11px]"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                {staticExpl.distractorAnalysisVi}
              </div>
            ))}

          {/* Trap warning */}
          {staticExpl.trapNoteVi && (
            <div
              className="px-2.5 py-1.5 rounded-lg border text-[11px] flex items-start gap-1.5"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderColor: 'var(--amber-border)',
                color: 'var(--text)',
              }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--amber-text)' }} />
              <span>
                <strong style={{ color: 'var(--amber-text)' }}>Bẫy hay gặp:</strong> {staticExpl.trapNoteVi}
              </span>
            </div>
          )}

          {/* Layer 4A: Formula / Strategy */}
          {(staticExpl.theoryTitle || staticExpl.theoryFormula) && (
            <div
              data-testid="tier1-grammar-rule"
              className="px-2.5 py-1.5 rounded-lg border text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--zone-border)',
                color: 'var(--accent-text)',
              }}
            >
              {staticExpl.theoryTitle && (
                <span className="font-bold">Công thức: {staticExpl.theoryTitle}</span>
              )}
              {staticExpl.theoryFormula && (
                <code
                  className="font-mono text-[10.5px] px-1.5 py-0.5 rounded border"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--zone-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {staticExpl.theoryFormula}
                </code>
              )}
            </div>
          )}

          {/* Layer 4B: 1-click Save Vocab to FSRS v5 */}
          {staticExpl.vocabItems && staticExpl.vocabItems.length > 0 && (
            <div
              data-testid="tier1-vocab-save-row"
              className="flex flex-wrap items-center gap-1.5 pt-0.5"
            >
              <span className="text-[10.5px] font-semibold" style={{ color: 'var(--text3)' }}>
                Từ vựng lõi:
              </span>
              {staticExpl.vocabItems.slice(0, 3).map((v) => {
                const key = v.word.trim().toLowerCase();
                const isSaved = existingWordSet.has(key) || Boolean(savedLocal[key]);
                const shortMeaning = pickContextualShortMeaning(v, contextForVocab);
                return (
                  <FsrsQuickSaveChip
                    key={key}
                    variant="tier1"
                    word={v.word}
                    shortMeaning={shortMeaning}
                    title={`${v.word} ${v.phonetic || ''}: ${v.meaning}`}
                    isSaved={isSaved}
                    onSave={() => handleSaveVocab(v)}
                    testId={`tier1-save-vocab-${key.replace(/\s+/g, '-')}`}
                  />
                );
              })}
            </div>
          )}

          {/* Contextual Deep-Dive Bridge (3 contextual 1-tap actions + quiet secondary utilities) */}
          <div
            data-testid="tier1-practice-similar-row"
            className="pt-2.5 mt-1 border-t space-y-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="btn-tier2-ask-co-my"
                disabled={thinking}
                onClick={() => handleBridgeAsk(bridgePrompts.primaryPrompt, true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-lg text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50 hover:opacity-92"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{bridgePrompts.primaryLabel}</span>
              </button>

              {bridgePrompts.secondary.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={thinking}
                  onClick={() => handleBridgeAsk(chip.prompt, false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] sm:min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50 hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--tutor-border, var(--zone-border))',
                    color: 'var(--tutor-accent, var(--accent-text))',
                  }}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              {onPracticeSimilar && (
                <button
                  type="button"
                  data-testid="btn-practice-similar-from-expl"
                  onClick={() =>
                    onPracticeSimilar(
                      inferPracticePresetFromQuestion({
                        questionNumber: question.number,
                        partLabel: question.partLabel,
                        theoryTitle: staticExpl.theoryTitle,
                        explanationVi: staticExpl.explanationVi,
                        skillTags: question.skillTags,
                        targetLevel,
                        sourceLabel: `Luyện thêm dạng câu Câu ${question.number}`,
                      })
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[10.5px] font-semibold cursor-pointer hover:opacity-85 shrink-0"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <span>Luyện 10 câu cùng dạng</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
              {!isCustomExam && (
                <button
                  type="button"
                  data-testid="btn-share-question-to-chat"
                  onClick={() => {
                    const spec = AI_GENERATED_EXAM_SPECS.find((e) => e.id === examId);
                    if (typeof window !== 'undefined') {
                      try {
                        window.sessionStorage.setItem(
                          PENDING_CHAT_REF_STORAGE_KEY,
                          JSON.stringify({
                            type: 'exam_question',
                            id: `${examId}#q${question.number}`,
                            title: `${spec?.bookGroup || 'Đề TOEIC'} · Câu ${question.number}`,
                            subtitle: spec?.badge || question.partLabel,
                            examId,
                            questionNumber: question.number,
                          })
                        );
                      } catch {
                        // ignore storage errors
                      }
                    }
                    const st = useWordNestStore.getState();
                    st.showToast(
                      `Đã đính kèm Câu ${question.number} vào Tin nhắn — chọn người nhận để gửi nhé!`,
                      'success'
                    );
                    st.setActiveTab('messages');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10.5px] font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--text2)' }}
                  title="Gửi câu này qua Tin nhắn cho bạn bè hoặc giáo viên"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>Gửi qua Tin nhắn</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
            {hasKey
              ? `Đáp án chuẩn của Câu ${question.number} là ${question.correctAnswer}. Nếu vẫn còn băn khoăn, bấm bên dưới để Cô My phân tích cặn kẽ.`
              : `Bấm bên dưới để Cô My soi ngữ cảnh và chốt đáp án chi tiết cho Câu ${question.number}.`}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="btn-tier2-ask-co-my"
              disabled={thinking}
              onClick={() => handleBridgeAsk(bridgePrompts.primaryPrompt, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-lg text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50 hover:opacity-92"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{bridgePrompts.primaryLabel}</span>
            </button>
            {bridgePrompts.secondary.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={thinking}
                onClick={() => handleBridgeAsk(chip.prompt, false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] sm:min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50 hover:opacity-85"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--tutor-border, var(--zone-border))',
                  color: 'var(--tutor-accent, var(--accent-text))',
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

export const TutorTheoryCard = React.memo(function TutorTheoryCard({
  theoryCard,
  onDismiss,
}: {
  theoryCard: ActiveTheoryCard;
  onDismiss: () => void;
}) {
  return (
    <div
      className="rounded-2xl border p-3 space-y-1"
      style={{
        borderColor: 'var(--blue-border)',
        backgroundColor: 'var(--blue-soft)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[11px] font-bold flex items-center gap-1.5"
          style={{ color: 'var(--blue-text)' }}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          {theoryCard.title}
        </span>
        <button
          type="button"
          onClick={onDismiss}
          className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          style={{ color: 'var(--blue-text)' }}
          aria-label="Đóng thẻ lý thuyết"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-xs font-mono font-semibold whitespace-pre-line" style={{ color: 'var(--text)' }}>
        {theoryCard.formula}
      </p>
      {theoryCard.example && (
        <p className="text-[11px] italic" style={{ color: 'var(--text2)' }}>
          VD: {theoryCard.example}
        </p>
      )}
    </div>
  );
});
