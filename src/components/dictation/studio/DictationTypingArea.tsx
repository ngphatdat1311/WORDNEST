'use client';

import React, { useCallback, useRef } from 'react';
import {
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  FileEdit,
  Keyboard,
  Languages,
  Lightbulb,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { formatTime, isDictationWordMatch } from '@/lib/dictation-engine';
import { extractImeKeyFromKeyboardEvent } from '@/lib/vietnamese-ime-guard';
import { ShadowingPanel } from '../../ShadowingPanel';
import { InlineTeacherCoachButton } from '../../exam/InlineTeacherCoachButton';
import type { DictationTypingAreaProps } from './dictation-studio-types';

export function DictationTypingArea({
  lesson,
  isAudioLesson,
  segIndex,
  currentSeg,
  mode,
  tokens,
  blankIndices,
  scrambledChips,
  savedWordNorms,
  completedIds,
  fullWords,
  fullEval,
  activeFullIdx,
  imeMode,
  autoJumpWord,
  struggledWords,
  blankInputs,
  tappedChipIds,
  wrongChipId,
  revealed,
  completedNow,
  showVi,
  showShadowing,
  playbackRate,
  isPlaying,
  aiTranscribing,
  viCacheReady,
  loadingVi,
  retranslatingAi,
  editingVi,
  editViDraft,
  currentViEntry,
  currentVi,
  onChangeMode,
  onChangeImeMode,
  onToggleAutoJumpWord,
  onReplayAudioSlow,
  onSetActiveFullIdx,
  onFullWordChange,
  onBlankInputChange,
  onChipTap,
  onFocusFullSlot,
  onFindNextEditableFullSlot,
  onFindPrevEditableFullSlot,
  onPlaySegment,
  onTogglePlayPause,
  onRewindTwoSeconds,
  onNextSegment,
  onHint,
  onToggleReveal,
  onToggleVi,
  onToggleShadowing,
  onLookupWord,
  onTriggerAiTranscribe,
  onOpenManualModal,
  onChangeEditViDraft,
  onStartEditVi,
  onCancelEditVi,
  onSaveManualVi,
  onRetryVietsub,
  onRetranslateVietsubAi,
}: DictationTypingAreaProps) {
  const lastImeKeyRef = useRef<{ key: string; ts: number } | null>(null);

  const captureImeKey = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    const key = extractImeKeyFromKeyboardEvent(e);
    if (key) {
      lastImeKeyRef.current = { key, ts: Date.now() };
    }
  }, []);

  const consumeRecentImeKey = useCallback((): string | null => {
    const entry = lastImeKeyRef.current;
    lastImeKeyRef.current = null;
    if (!entry || Date.now() - entry.ts > 500) return null;
    return entry.key;
  }, []);

  if (!currentSeg) {
    return (
      <div className="bg-warm-card rounded-2xl p-8 text-center space-y-4">
        <p className="font-medium">Bài nghe này chưa có câu phụ đề nào</p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {!isAudioLesson && lesson.youtubeId && (
            <button
              type="button"
              disabled={aiTranscribing}
              onClick={onTriggerAiTranscribe}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {aiTranscribing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  AI đang nghe video...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  AI nghe video &amp; tạo phụ đề
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenManualModal}
            className="px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--text2)',
              backgroundColor: 'var(--bg)',
            }}
          >
            Dán phụ đề / SRT thủ công
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-warm-card rounded-2xl p-4 sm:p-6 space-y-4">
        {/* Sentence Progress & Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums"
              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
            >
              Câu {segIndex + 1} / {lesson.segments.length}
            </span>
            <span className="text-xs font-mono" style={{ color: 'var(--text3)' }}>
              {formatTime(currentSeg.start)} – {formatTime(currentSeg.end)}
            </span>
            {completedIds.has(currentSeg.id) && (
              <span
                className="inline-flex items-center gap-1 text-xs font-medium"
                style={{ color: 'var(--green-text)' }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Đã xong
              </span>
            )}
          </div>

          {/* 3 Modes Switcher */}
          <div
            className="inline-flex rounded-xl p-1 border"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            {(
              [
                { id: 'tap', label: 'Chạm từ', icon: Wand2 },
                { id: 'blanks', label: 'Điền khuyết', icon: Sparkles },
                { id: 'full', label: 'Gõ full', icon: Keyboard },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeMode(m.id)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--card)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text3)',
                    boxShadow: active ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── MODE 1: TAP TO ORDER ── */}
        {mode === 'tap' && !revealed && (
          <div className="space-y-4">
            <div
              className="min-h-[76px] rounded-2xl p-3.5 border-2 border-dashed flex flex-wrap gap-2 items-center transition-colors"
              style={{
                backgroundColor: completedNow ? 'var(--green-soft)' : 'var(--bg)',
                borderColor: completedNow ? 'var(--green-border)' : 'var(--border2)',
              }}
            >
              {tappedChipIds.length === 0 ? (
                <span className="text-sm italic" style={{ color: 'var(--text3)' }}>
                  Nghe và chạm vào các từ bên dưới theo đúng thứ tự...
                </span>
              ) : (
                tappedChipIds.map((id, i) => {
                  const tok = tokens[i];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => completedNow && onLookupWord(tok.clean)}
                      className="px-3 py-1.5 rounded-xl text-sm font-medium border transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: completedNow ? 'var(--green)' : 'var(--accent)',
                        color: completedNow ? 'var(--green)' : 'var(--text)',
                      }}
                    >
                      {tok?.raw}
                    </button>
                  );
                })
              )}
            </div>

            {!completedNow && (
              <div className="flex flex-wrap gap-2">
                {scrambledChips.map((chip) => {
                  const used = tappedChipIds.includes(chip.id);
                  const isWrong = wrongChipId === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={used}
                      onClick={() => onChipTap(chip.id, chip.token.normalized)}
                      className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-all cursor-pointer active:scale-95 ${
                        used ? 'opacity-20 pointer-events-none' : ''
                      } ${isWrong ? 'animate-pulse' : ''}`}
                      style={{
                        backgroundColor: isWrong ? 'var(--red-soft)' : 'var(--card)',
                        borderColor: isWrong ? 'var(--red)' : 'var(--border)',
                        color: isWrong ? 'var(--red)' : 'var(--text)',
                      }}
                    >
                      {chip.token.clean}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── MODE 2: FILL IN THE BLANKS ── */}
        {mode === 'blanks' && !revealed && (
          <div
            className="rounded-2xl p-4 sm:p-5 border flex flex-wrap items-center content-start gap-x-1.5 gap-y-2.5"
            style={{
              backgroundColor: completedNow ? 'var(--green-soft)' : 'var(--bg)',
              borderColor: completedNow ? 'var(--green-border)' : 'var(--border)',
            }}
          >
            {tokens.map((tok, idx) => {
              const isBlank = blankIndices.includes(idx);
              const isSaved = savedWordNorms.has(tok.normalized);
              if (!isBlank) {
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onLookupWord(tok.clean)}
                    className={`inline-flex items-center h-9 font-serif-display text-base sm:text-lg leading-none border-b-2 border-transparent hover:underline decoration-dotted underline-offset-4 cursor-pointer rounded px-0.5 ${
                      isSaved ? 'underline decoration-2' : ''
                    }`}
                    style={{
                      color: 'var(--text)',
                      textDecorationColor: isSaved ? 'var(--gold)' : undefined,
                    }}
                    title={
                      isSaved
                        ? 'Từ đã có trong kho WordNest — chạm để xem lại'
                        : 'Chạm để tra từ'
                    }
                  >
                    {tok.raw}
                  </button>
                );
              }

              const val = blankInputs[idx] || '';
              const isRight = isDictationWordMatch(val, tok.normalized);
              const widthCh = Math.max(5, tok.clean.length + 2, val.length + 2);

              return (
                <span
                  key={idx}
                  className="inline-flex items-center h-9 font-serif-display text-base sm:text-lg leading-none"
                >
                  {tok.leadingPunct}
                  <input
                    type="text"
                    lang="en"
                    inputMode="text"
                    data-blank-idx={idx}
                    value={val}
                    onChange={(e) =>
                      onBlankInputChange(
                        idx,
                        e.target.value,
                        e.target.selectionStart,
                        e.currentTarget,
                        consumeRecentImeKey()
                      )
                    }
                    onKeyDown={(e) => {
                      captureImeKey(e);
                      const pos = blankIndices.indexOf(idx);
                      if (e.key === 'Tab' && !e.shiftKey) {
                        e.preventDefault();
                        e.stopPropagation();
                        onPlaySegment();
                        return;
                      }
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        if (e.key === 'Enter' && (completedNow || revealed)) {
                          onNextSegment();
                          return;
                        }
                        const nextIdx = blankIndices[pos + 1];
                        if (nextIdx !== undefined) {
                          document
                            .querySelector<HTMLInputElement>(`input[data-blank-idx="${nextIdx}"]`)
                            ?.focus();
                        } else if (e.key === 'Enter') {
                          onPlaySegment();
                        }
                      } else if (e.key === 'Backspace' && !val && pos > 0) {
                        const prevIdx = blankIndices[pos - 1];
                        document
                          .querySelector<HTMLInputElement>(`input[data-blank-idx="${prevIdx}"]`)
                          ?.focus();
                      }
                    }}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    style={{
                      width: `${widthCh}ch`,
                      maxWidth: '100%',
                      backgroundColor: isRight ? 'var(--green-soft)' : 'var(--card)',
                      borderColor: isRight ? 'var(--green)' : 'var(--accent)',
                      color: isRight ? 'var(--green)' : 'var(--text)',
                    }}
                    className="h-9 border-b-2 rounded-t-md px-1.5 text-center font-serif-display font-medium leading-none outline-none text-base sm:text-lg transition-colors"
                    placeholder={'•'.repeat(Math.min(6, tok.clean.length))}
                  />
                  {tok.trailingPunct}
                </span>
              );
            })}
          </div>
        )}

        {/* ── MODE 3: FULL DICTATION (PER-WORD EDITABLE INLINE SLOTS + UNIKEY GUARD) ── */}
        {mode === 'full' && !revealed && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-0.5">
              <span style={{ color: 'var(--text3)' }}>
                Gõ trực tiếp lên từng gạch · Bấm vào bất kỳ từ sai nào để sửa ·{' '}
                <kbd
                  className="px-1 py-0.5 rounded border text-[10px]"
                  style={{ borderColor: 'var(--border)' }}
                >
                  Tab
                </kbd>{' '}
                nghe lại
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  data-testid="dictation-ime-mode-group"
                  role="group"
                  aria-label="Kiểu gõ tiếng Việt"
                  className="inline-flex items-center rounded-md border p-0.5 text-[10.5px] font-semibold"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                  title="Chọn Telex hoặc VNI để gõ tiếng Anh không bị nhảy dấu kể cả khi đang bật Unikey"
                >
                  {(
                    [
                      { id: 'telex' as const, label: 'Telex' },
                      { id: 'vni' as const, label: 'VNI' },
                      { id: 'off' as const, label: 'Tắt IME' },
                    ] as const
                  ).map((opt) => {
                    const active = imeMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`dictation-ime-${opt.id}`}
                        onClick={() => onChangeImeMode(opt.id)}
                        className="px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'transparent',
                          color: active ? '#fff' : 'var(--text3)',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  data-testid="dictation-auto-jump-toggle"
                  onClick={onToggleAutoJumpWord}
                  className="px-2 py-0.5 rounded-md border text-[10.5px] font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: autoJumpWord ? 'var(--accent-soft)' : 'var(--bg2)',
                    borderColor: autoJumpWord ? 'var(--accent)' : 'var(--border)',
                    color: autoJumpWord ? 'var(--accent-text)' : 'var(--text3)',
                  }}
                  title="Bật để tự chuyển sang ô tiếp theo khi gõ đúng từ; Tắt để tự bấm phím Space chuyển ô"
                >
                  {autoJumpWord ? 'Tự nhảy ô ✓' : 'Space chuyển ô'}
                </button>
                {fullEval.totalCount > 0 && (
                  <span
                    className="font-semibold tabular-nums px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor: fullEval.isComplete ? 'var(--green-soft)' : 'var(--bg2)',
                      color: fullEval.isComplete ? 'var(--green)' : 'var(--text2)',
                    }}
                  >
                    {fullEval.correctCount}/{fullEval.totalCount} từ đúng
                  </span>
                )}
              </div>
            </div>

            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  const firstUnsolved = fullEval.slots.findIndex((s) => s.status !== 'correct');
                  if (firstUnsolved !== -1) onFocusFullSlot(firstUnsolved, 'end');
                }
              }}
              className="rounded-2xl p-4 sm:p-5 border-2 min-h-[88px] flex flex-wrap gap-x-2 gap-y-2.5 items-center content-start cursor-text transition-colors"
              style={{
                backgroundColor: completedNow
                  ? 'var(--green-soft)'
                  : activeFullIdx !== null
                    ? 'var(--card)'
                    : 'var(--bg)',
                borderColor: completedNow
                  ? 'var(--green-border)'
                  : activeFullIdx !== null
                    ? 'var(--accent)'
                    : 'var(--border)',
              }}
            >
              {fullEval.slots.map((slot, idx) => {
                const val = slot.typed;
                const widthCh = Math.max(
                  slot.token.clean.length + 1.4,
                  val.length + 1.4,
                  3.4
                );

                if (slot.status === 'correct') {
                  return (
                    <span
                      key={idx}
                      className="inline-flex items-center h-9 px-1.5 rounded-t-md border-b-2 font-serif-display text-base sm:text-lg leading-none box-border transition-colors"
                      style={{
                        minWidth: `${widthCh}ch`,
                        borderColor: 'var(--green-border)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onLookupWord(slot.token.clean);
                        }}
                        className="font-serif-display text-base sm:text-lg font-medium leading-none hover:underline cursor-pointer"
                        style={{ color: 'var(--green-text)' }}
                        title="Từ đã đúng — chạm để tra từ điển / AI Coach"
                      >
                        {slot.token.raw}
                      </button>
                    </span>
                  );
                }

                const isFocusedSlot = activeFullIdx === idx;
                const isWrong = slot.status === 'wrong';
                const isPartial = slot.status === 'partial';

                return (
                  <input
                    key={idx}
                    type="text"
                    lang="en"
                    inputMode="text"
                    data-full-word-idx={idx}
                    aria-label={`Từ thứ ${idx + 1} trong câu`}
                    value={val}
                    onFocus={() => onSetActiveFullIdx(idx)}
                    onBlur={() => onSetActiveFullIdx((cur) => (cur === idx ? null : cur))}
                    onChange={(e) =>
                      onFullWordChange(
                        idx,
                        e.target.value,
                        e.target.selectionStart,
                        e.currentTarget,
                        consumeRecentImeKey()
                      )
                    }
                    onKeyDown={(e) => {
                      captureImeKey(e);
                      const inputEl = e.currentTarget;
                      const selStart = inputEl.selectionStart ?? 0;
                      const selEnd = inputEl.selectionEnd ?? 0;

                      if (e.key === 'Tab' && !e.shiftKey) {
                        e.preventDefault();
                        e.stopPropagation();
                        onPlaySegment();
                        return;
                      }
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        if (completedNow || revealed) {
                          onNextSegment();
                        } else {
                          onPlaySegment();
                        }
                        return;
                      }
                      if (e.key === ' ' && val.trim().length > 0 && selStart === val.length) {
                        e.preventDefault();
                        const nextIdx = onFindNextEditableFullSlot(idx, fullWords);
                        if (nextIdx !== null) onFocusFullSlot(nextIdx, 'start');
                        return;
                      }
                      if (e.key === 'Backspace' && selStart === 0 && selEnd === 0) {
                        const prevIdx = onFindPrevEditableFullSlot(idx, fullWords);
                        if (prevIdx !== null) {
                          e.preventDefault();
                          onFocusFullSlot(prevIdx, 'end');
                        }
                        return;
                      }
                      if (
                        e.key === 'ArrowLeft' &&
                        !e.altKey &&
                        !e.ctrlKey &&
                        !e.metaKey &&
                        selStart === 0 &&
                        selEnd === 0
                      ) {
                        const prevIdx = onFindPrevEditableFullSlot(idx, fullWords);
                        if (prevIdx !== null) {
                          e.preventDefault();
                          onFocusFullSlot(prevIdx, 'end');
                        }
                        return;
                      }
                      if (
                        e.key === 'ArrowRight' &&
                        !e.altKey &&
                        !e.ctrlKey &&
                        !e.metaKey &&
                        selStart === val.length &&
                        selEnd === val.length
                      ) {
                        const nextIdx = onFindNextEditableFullSlot(idx, fullWords);
                        if (nextIdx !== null) {
                          e.preventDefault();
                          onFocusFullSlot(nextIdx, 'start');
                        }
                      }
                    }}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    style={{
                      width: `${widthCh}ch`,
                      maxWidth: '100%',
                      backgroundColor: isWrong
                        ? 'var(--red-soft)'
                        : isPartial || isFocusedSlot
                          ? 'var(--accent-soft)'
                          : 'transparent',
                      borderColor: isWrong
                        ? 'var(--red)'
                        : isPartial || isFocusedSlot
                          ? 'var(--accent)'
                          : 'var(--border2)',
                      color: isWrong
                        ? 'var(--red)'
                        : isPartial
                          ? 'var(--accent)'
                          : 'var(--text)',
                    }}
                    className="h-9 px-1.5 rounded-t-md border-b-2 font-serif-display text-base sm:text-lg leading-none outline-none box-border transition-colors"
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* ── REVEALED / COMPLETED TRANSCRIPT WITH AUTO-HIGHLIGHT SAVED WORDS ── */}
        {(revealed || completedNow) && (
          <div
            className="rounded-2xl p-4 border space-y-2"
            style={{
              backgroundColor: completedNow ? 'var(--green-soft)' : 'var(--accent-soft)',
              borderColor: completedNow ? 'var(--green-border)' : 'var(--border2)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span
                className="inline-flex items-center gap-1.5"
                style={{ color: completedNow ? 'var(--green)' : 'var(--accent)' }}
              >
                {completedNow ? (
                  <>
                    <Check className="w-4 h-4" /> Chính xác tuyệt đối!
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" /> Đáp án câu này
                  </>
                )}
              </span>
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-normal"
                style={{ color: 'var(--text3)' }}
              >
                <BookmarkCheck className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                Từ tô vàng đã có trong WordNest · Chạm từ bất kỳ để tra/lưu
              </span>
            </div>

            <div className="flex flex-wrap gap-x-1.5 gap-y-1.5 pt-1">
              {tokens.map((tok, idx) => {
                const isSaved = savedWordNorms.has(tok.normalized);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onLookupWord(tok.clean)}
                    className="font-serif-display text-base sm:text-lg px-1.5 py-0.5 rounded-lg hover:underline decoration-2 underline-offset-4 transition-colors cursor-pointer"
                    style={{
                      color: isSaved ? 'var(--gold)' : 'var(--text)',
                      backgroundColor: isSaved ? 'var(--gold-soft)' : 'transparent',
                      fontWeight: isSaved ? 600 : 400,
                    }}
                    title={
                      isSaved
                        ? `"${tok.clean}" đã có trong kho WordNest — chạm để ôn lại`
                        : `Tra và lưu "${tok.clean}" vào WordNest`
                    }
                  >
                    {tok.raw}
                  </button>
                );
              })}
            </div>

            {struggledWords.length > 0 && (
              <div
                className="pt-2 border-t flex flex-wrap items-center gap-1.5 text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="font-medium" style={{ color: 'var(--text2)' }}>
                  Từ vừa cần gợi ý (chạm để lưu vào Sổ từ ôn tập):
                </span>
                {struggledWords.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => onLookupWord(sw)}
                    className="px-2 py-0.5 rounded-full border font-medium cursor-pointer transition-colors hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    + {sw}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SHADOWING PRONUNCIATION PANEL */}
        {showShadowing && (
          <ShadowingPanel
            key={currentSeg.id}
            targetText={currentSeg.text}
            segmentDurationMs={Math.max(
              1200,
              Math.round(((currentSeg.end - currentSeg.start) / Math.max(0.5, playbackRate)) * 1000)
            )}
            onReplayAudio={onPlaySegment}
            onReplayAudioSlow={onReplayAudioSlow}
          />
        )}

        {/* CONNECTED-SPEECH COACH */}
        {(revealed || completedNow) && (
          <InlineTeacherCoachButton
            key={`dc_${currentSeg.id}`}
            mode="dictation_coach"
            targetSentence={currentSeg.text}
            studentTyped={mode === 'full' ? fullWords.filter(Boolean).join(' ') : undefined}
            viTranslation={currentVi || undefined}
          />
        )}

        {/* Vietnamese Translation Box (4-Tier Context-Aware Vietsub) */}
        {showVi && (
          <div
            className="rounded-xl px-3.5 py-2.5 text-sm border space-y-2"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            {editingVi ? (
              <div
                data-vi-edit="true"
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <input
                  type="text"
                  value={editViDraft}
                  onChange={(e) => onChangeEditViDraft(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onSaveManualVi();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      onCancelEditVi();
                    }
                  }}
                  placeholder="Nhập bản dịch tiếng Việt chuẩn hơn..."
                  autoFocus
                  className="flex-1 rounded-lg px-2.5 py-1.5 text-sm border outline-none"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--accent)',
                    color: 'var(--text)',
                  }}
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onSaveManualVi}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
                  >
                    Lưu
                  </button>
                  <button
                    type="button"
                    onClick={onCancelEditVi}
                    className="px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                  >
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <Languages
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--accent-text)' }}
                  />
                  <div className="min-w-0 flex-1">
                    {loadingVi || !viCacheReady ? (
                      <span className="text-xs italic inline-flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Đang dịch theo ngữ cảnh...
                      </span>
                    ) : currentVi ? (
                      <p className="leading-relaxed break-words">{currentVi}</p>
                    ) : (
                      <span className="text-xs italic" style={{ color: 'var(--text3)' }}>
                        Chưa tải được bản dịch tiếng Việt cho câu này.
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                  {currentViEntry?.source && !loadingVi && (
                    <span
                      className="text-[10px] font-medium px-2 py-0.5 rounded-full border"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--card)',
                        color:
                          currentViEntry.source === 'youtube'
                            ? 'var(--green)'
                            : currentViEntry.source === 'ai'
                              ? 'var(--accent)'
                              : 'var(--text3)',
                      }}
                    >
                      {currentViEntry.source === 'youtube'
                        ? 'Vietsub YouTube'
                        : currentViEntry.source === 'ai'
                          ? 'AI ngữ cảnh'
                          : currentViEntry.source === 'manual'
                            ? 'Đã chỉnh tay'
                            : 'Google Dịch'}
                    </span>
                  )}

                  {!loadingVi && !currentVi && (
                    <button
                      type="button"
                      onClick={onRetryVietsub}
                      className="px-2 py-0.5 rounded-lg text-[11px] font-medium border cursor-pointer"
                      style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                    >
                      Thử lại
                    </button>
                  )}

                  {!loadingVi &&
                    currentVi &&
                    currentViEntry?.source !== 'ai' &&
                    currentViEntry?.source !== 'youtube' &&
                    currentViEntry?.source !== 'manual' && (
                      <button
                        type="button"
                        disabled={retranslatingAi}
                        onClick={onRetranslateVietsubAi}
                        title="Dịch lại đoạn này theo ngữ cảnh bằng Gemini AI"
                        className="px-2 py-0.5 rounded-lg text-[11px] font-medium border inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                      >
                        {retranslatingAi ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        Dịch AI
                      </button>
                    )}

                  {!loadingVi && (
                    <button
                      type="button"
                      onClick={onStartEditVi}
                      title="Chỉnh sửa bản dịch tiếng Việt cho câu này"
                      aria-label="Chỉnh sửa bản dịch tiếng Việt"
                      className="p-1 rounded-lg border cursor-pointer opacity-70 hover:opacity-100"
                      style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                    >
                      <FileEdit className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onHint}
              disabled={completedNow || revealed}
              className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              <Lightbulb className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
              Gợi ý
            </button>

            <button
              type="button"
              onClick={onToggleReveal}
              className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              <Eye className="w-3.5 h-3.5" />
              {revealed ? 'Ẩn' : 'Đáp án'}
            </button>

            <button
              type="button"
              onClick={onToggleVi}
              className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: showVi ? 'var(--accent-soft)' : 'transparent',
                borderColor: showVi ? 'var(--accent)' : 'var(--border)',
                color: showVi ? 'var(--accent)' : 'var(--text2)',
              }}
            >
              <Languages className="w-3.5 h-3.5" />
              Dịch
            </button>

            <button
              type="button"
              onClick={onToggleShadowing}
              className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: showShadowing ? 'var(--accent-soft)' : 'transparent',
                borderColor: showShadowing ? 'var(--accent)' : 'var(--border)',
                color: showShadowing ? 'var(--accent)' : 'var(--text2)',
              }}
            >
              <Mic className="w-3.5 h-3.5" />
              Shadowing
            </button>
          </div>

          {segIndex < lesson.segments.length - 1 && (
            <button
              type="button"
              onClick={onNextSegment}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor: completedNow || revealed ? 'var(--green)' : 'var(--accent)',
              }}
            >
              Câu tiếp
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="hidden md:block text-[11px]" style={{ color: 'var(--text3)' }}>
          Phím tắt: <kbd className="px-1.5 py-0.5 rounded border">Tab</kbd> nghe lại câu ·{' '}
          <kbd className="px-1.5 py-0.5 rounded border">Enter</kbd> sang câu tiếp khi xong ·{' '}
          <kbd className="px-1.5 py-0.5 rounded border">Alt + ←/→</kbd> chuyển câu
        </p>
      </div>

      {/* MOBILE FLOATING QUICK-REPLAY PILL (Always 1 thumb-tap away above bottom nav!) */}
      <div className="lg:hidden fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20">
        <div
          className="rounded-full px-2 py-1.5 shadow-lg border backdrop-blur-md flex items-center gap-1.5"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--card) 94%, transparent)',
            borderColor: 'var(--border2)',
          }}
        >
          <button
            type="button"
            onClick={onRewindTwoSeconds}
            className="px-2.5 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            style={{ color: 'var(--text2)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" /> -2s
          </button>
          <button
            type="button"
            onClick={onTogglePlayPause}
            className="px-3.5 py-1 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            {isPlaying ? 'Dừng' : 'Nghe lại'}
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onHint}
            disabled={completedNow || revealed}
            className="px-2.5 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer"
            style={{ color: 'var(--gold)' }}
          >
            <Lightbulb className="w-3.5 h-3.5" /> Gợi ý
          </button>
        </div>
      </div>
    </>
  );
}
