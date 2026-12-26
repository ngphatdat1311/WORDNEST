'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Flag, Loader2, Send, X } from 'lucide-react';
import { useDialogA11y } from '@/lib/use-focus-trap';

export type QuestionReportReason =
  | 'wrong_answer'
  | 'typo_display'
  | 'audio_image_mismatch'
  | 'other';

const REPORT_REASONS: ReadonlyArray<{ id: QuestionReportReason; label: string }> = [
  { id: 'wrong_answer', label: 'Đáp án chưa khớp / nghi sai đáp án' },
  { id: 'typo_display', label: 'Lỗi chính tả / hiển thị đề' },
  { id: 'audio_image_mismatch', label: 'Audio hoặc hình ảnh bị lệch' },
  { id: 'other', label: 'Góp ý khác cho câu này' },
];

interface QuestionReportModalProps {
  examId: string;
  examTitle: string;
  questionId: string;
  questionNumber: number;
  onClose: () => void;
  onSubmitted: (questionNumber: number) => void;
}

export function QuestionReportModal({
  examId,
  examTitle,
  questionId,
  questionNumber,
  onClose,
  onSubmitted,
}: QuestionReportModalProps) {
  const [reason, setReason] = useState<QuestionReportReason>('wrong_answer');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(true, dialogRef);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      examId,
      examTitle,
      questionId,
      questionNumber,
      reason,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    };

    try {
      const existingRaw = localStorage.getItem('wordnest_question_reports_v1');
      const existing = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
      const next = [payload, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
      localStorage.setItem('wordnest_question_reports_v1', JSON.stringify(next));
    } catch {
      // Ignore localStorage failures
    }

    try {
      await fetch('/api/question-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // Offline resilient: already stored locally
    } finally {
      setSubmitting(false);
      onSubmitted(questionNumber);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Báo lỗi Câu ${questionNumber}`}
        data-testid="question-report-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(245,158,11,0.14)', color: '#B45309' }}
            >
              <Flag className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-serif-display text-base font-bold leading-tight">
                Báo lỗi Câu {questionNumber}
              </h2>
              <p className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                {examTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp báo lỗi"
            className="p-1.5 rounded-xl border hover:opacity-80 cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
              Bạn phát hiện vấn đề gì ở câu này?
            </div>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((item) => {
                const selected = reason === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`report-reason-${item.id}`}
                    onClick={() => setReason(item.id)}
                    className="w-full text-left px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: selected ? 'var(--accent)' : 'var(--border)',
                      color: selected ? 'var(--accent-text)' : 'var(--text)',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold block" style={{ color: 'var(--text2)' }}>
              Ghi chú ngắn thêm (không bắt buộc):
            </label>
            <textarea
              rows={3}
              data-testid="report-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Đáp án B đúng theo câu 2 trong bài đọc, hoặc audio câu này bị chậm 3 giây..."
              className="w-full rounded-xl border p-3 text-xs leading-relaxed outline-none resize-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text2)' }}
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="btn-submit-question-report"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Gửi báo lỗi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
