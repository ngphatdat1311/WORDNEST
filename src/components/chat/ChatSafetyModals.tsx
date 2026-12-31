'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Ban, Flag, Loader2, ShieldAlert, X } from 'lucide-react';
import {
  ALLOWED_CHAT_REPORT_REASONS,
  CHAT_LIMITS,
  CHAT_REPORT_REASON_LABELS,
  formatRoleBadgeLabel,
  type ChatBlockEntry,
  type ChatReportReason,
} from '@/lib/chat-types';
import { useDialogA11y } from '@/lib/use-focus-trap';

interface ChatReportModalProps {
  open: boolean;
  targetName: string;
  messagePreview?: string | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (reason: ChatReportReason, note: string) => Promise<void>;
}

export function ChatReportModal({
  open,
  targetName,
  messagePreview,
  submitting,
  onClose,
  onSubmit,
}: ChatReportModalProps) {
  const [reason, setReason] = useState<ChatReportReason>('spam');
  const [note, setNote] = useState('');
  const [prevOpen, setPrevOpen] = useState(open);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(open, dialogRef);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setReason('spam');
      setNote('');
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-report-title"
      data-testid="chat-report-modal"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="w-4.5 h-4.5 shrink-0" style={{ color: 'var(--red)' }} />
            <h2 id="chat-report-title" className="text-base font-semibold truncate">
              Báo cáo vi phạm
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          className="p-5 space-y-4 overflow-y-auto flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit(reason, note);
          }}
        >
          <div className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            Báo cáo về tài khoản <strong style={{ color: 'var(--text)' }}>{targetName}</strong> sẽ được lưu lại để Quản trị viên WordNest kiểm tra xử lý an toàn.
          </div>

          {messagePreview && (
            <div
              className="rounded-xl border p-3 text-xs italic line-clamp-3"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              “{messagePreview}”
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold" style={{ color: 'var(--text2)' }}>
              Chọn lý do báo cáo
            </label>
            <div className="space-y-1.5">
              {ALLOWED_CHAT_REPORT_REASONS.map((r) => (
                <label
                  key={r}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer"
                  style={{
                    backgroundColor: reason === r ? 'var(--accent-soft)' : 'var(--bg)',
                    borderColor: reason === r ? 'var(--border2)' : 'var(--border)',
                  }}
                >
                  <input
                    type="radio"
                    name="chat-report-reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="accent-[var(--accent)]"
                  />
                  <span className="font-medium">{CHAT_REPORT_REASON_LABELS[r]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="chat-report-note" className="font-semibold" style={{ color: 'var(--text2)' }}>
                Mô tả thêm (không bắt buộc)
              </label>
              <span style={{ color: 'var(--text3)' }}>
                {note.length}/{CHAT_LIMITS.MAX_REPORT_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="chat-report-note"
              rows={3}
              maxLength={CHAT_LIMITS.MAX_REPORT_NOTE_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi ngắn gọn điều xảy ra để Admin dễ kiểm tra..."
              className="w-full rounded-xl border p-3 text-xs resize-none focus:outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="submit-chat-report-btn"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--red)' }}
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Flag className="w-3.5 h-3.5" />}
              Gửi báo cáo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface BlockedUsersModalProps {
  open: boolean;
  blockedUsers: ChatBlockEntry[];
  busyUserId: string | null;
  onClose: () => void;
  onUnblock: (userId: string) => Promise<void>;
}

export function BlockedUsersModal({
  open,
  blockedUsers,
  busyUserId,
  onClose,
  onUnblock,
}: BlockedUsersModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(open, dialogRef);
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blocked-users-title"
      data-testid="blocked-users-modal"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4.5 h-4.5" style={{ color: 'var(--accent-text)' }} />
            <h2 id="blocked-users-title" className="text-base font-semibold">
              Danh sách đã chặn ({blockedUsers.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-2">
          {blockedUsers.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Ban className="w-7 h-7 mx-auto opacity-45" style={{ color: 'var(--text3)' }} />
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Bạn chưa chặn tài khoản nào.
              </p>
            </div>
          ) : (
            blockedUsers.map((entry) => (
              <div
                key={entry.blockedUserId}
                className="p-3 rounded-xl border flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{entry.displayName}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                    @{entry.username} · {formatRoleBadgeLabel(entry.role)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyUserId === entry.blockedUserId}
                  onClick={() => void onUnblock(entry.blockedUserId)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {busyUserId === entry.blockedUserId ? 'Đang xử lý...' : 'Bỏ chặn'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
