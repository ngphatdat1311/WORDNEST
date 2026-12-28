'use client';

import React, { useMemo, useState } from 'react';
import { ConfirmDialog, type ConfirmDialogVariant } from '../ConfirmDialog';

export interface AdminReasonConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  details?: React.ReactNode;
  variant?: ConfirmDialogVariant;
  confirmLabel?: string;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  minReasonLength?: number;
  loading?: boolean;
  testId?: string;
  onConfirm: (reason: string, idempotencyKey: string) => void | Promise<void>;
  onCancel: () => void;
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `wn_idem_${crypto.randomUUID()}`;
  }
  return `wn_idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Reusable confirmation dialog for sensitive/irreversible Admin actions.
 * Enforces an explicit Vietnamese reason (>= 5 chars) and attaches a single-use
 * idempotency key per open cycle to prevent duplicate execution on retries.
 */
export function AdminReasonConfirmDialog({
  open,
  title,
  description,
  details,
  variant = 'danger',
  confirmLabel = 'Xác nhận thực hiện',
  reasonLabel = 'Lý do thực hiện (bắt buộc lưu nhật ký kiểm toán)',
  reasonPlaceholder = 'Ví dụ: Học viên yêu cầu hỗ trợ / đã xác nhận sao kê...',
  minReasonLength = 5,
  loading = false,
  testId = 'admin-reason-confirm-dialog',
  onConfirm,
  onCancel,
}: AdminReasonConfirmDialogProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [openCycle, setOpenCycle] = useState(0);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setReason('');
      setError(null);
      setOpenCycle((c) => c + 1);
    }
  }

  const idempotencyKey = useMemo(() => {
    void openCycle;
    return makeIdempotencyKey();
  }, [openCycle]);

  const handleClose = () => {
    setReason('');
    setError(null);
    setOpenCycle((c) => c + 1);
    onCancel();
  };

  const handleConfirm = () => {
    const trimmed = reason.trim();
    if (trimmed.length < minReasonLength) {
      setError(`Vui lòng nhập lý do rõ ràng (tối thiểu ${minReasonLength} ký tự).`);
      return;
    }
    setError(null);
    void onConfirm(trimmed, idempotencyKey);
  };

  return (
    <ConfirmDialog
      open={open}
      title={title}
      description={description}
      variant={variant}
      confirmLabel={confirmLabel}
      loading={loading}
      testId={testId}
      onCancel={handleClose}
      onConfirm={handleConfirm}
      details={
        <div className="space-y-3">
          {details && <div className="space-y-1">{details}</div>}
          <div className="space-y-1.5">
            <label
              htmlFor={`${testId}-reason`}
              className="block text-[11px] font-semibold"
              style={{ color: 'var(--text)' }}
            >
              {reasonLabel}
            </label>
            <textarea
              id={`${testId}-reason`}
              data-testid={`${testId}-reason`}
              rows={2}
              maxLength={200}
              disabled={loading}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder={reasonPlaceholder}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none resize-none"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: error ? 'var(--red)' : 'var(--border)',
                color: 'var(--text)',
              }}
            />
            {error && (
              <div className="text-[11px] font-medium" style={{ color: 'var(--red)' }}>
                {error}
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
