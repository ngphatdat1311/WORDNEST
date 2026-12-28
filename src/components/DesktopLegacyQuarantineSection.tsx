'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArchiveRestore, EyeOff, Loader2, Trash2 } from 'lucide-react';
import type { WordNestLegacyQuarantineStatus } from '@/types/window';

const DELETE_CONFIRM_PHRASE = 'DELETE_LEGACY_QUARANTINE';

interface DesktopLegacyQuarantineSectionProps {
  open: boolean;
  currentUsername: string;
  onToast: (message: string, variant?: 'default' | 'success' | 'error') => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DesktopLegacyQuarantineSection({
  open,
  currentUsername,
  onToast,
}: DesktopLegacyQuarantineSectionProps) {
  const [status, setStatus] = useState<WordNestLegacyQuarantineStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<'claim' | 'dismiss' | 'delete' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Claim confirmation state (never pre-filled; user must explicitly type their own username)
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [ownerInput, setOwnerInput] = useState('');
  const [includeSecrets, setIncludeSecrets] = useState(false);
  const [hasConflict, setHasConflict] = useState(false);

  // Two-step permanent delete confirmation state
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deleteChecked, setDeleteChecked] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');

  const refreshStatus = useCallback(async () => {
    const bridge = typeof window !== 'undefined' ? window.wordnestDesktop?.legacyQuarantine : undefined;
    if (!bridge) {
      setStatus(null);
      return;
    }
    setLoading(true);
    try {
      const next = await bridge.getStatus();
      setStatus(next);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const bridge = typeof window !== 'undefined' ? window.wordnestDesktop?.legacyQuarantine : undefined;
    if (!bridge) return;
    void (async () => {
      try {
        const next = await bridge.getStatus();
        if (!cancelled) {
          setStatus(next);
          setFeedback(null);
          setShowClaimForm(false);
          setShowDeleteForm(false);
          setOwnerInput('');
          setIncludeSecrets(false);
          setHasConflict(false);
          setDeleteChecked(false);
          setDeletePhrase('');
        }
      } catch {
        if (!cancelled) {
          setStatus(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open || loading || !status?.hasQuarantinedData) {
    return null;
  }

  const normalizedExpected = currentUsername.trim().toLowerCase();
  const normalizedTyped = ownerInput.trim().toLowerCase();
  const ownerConfirmed = Boolean(normalizedExpected && normalizedTyped === normalizedExpected);
  const deleteConfirmed = deleteChecked && deletePhrase.trim() === DELETE_CONFIRM_PHRASE;

  const handleClaim = async (conflictPolicy: 'abort' | 'non_destructive_merge') => {
    const bridge = window.wordnestDesktop?.legacyQuarantine;
    if (!bridge || !ownerConfirmed) return;
    setBusyAction('claim');
    setFeedback(null);
    try {
      const res = await bridge.claim({
        confirmedOwnerIdentifier: ownerInput.trim(),
        includeSecrets,
        conflictPolicy,
      });
      if (res.ok) {
        setHasConflict(false);
        setShowClaimForm(false);
        setOwnerInput('');
        const msg = `Đã nhận ${res.claimedFiles ?? 0} tệp dữ liệu cũ vào phân vùng hiện tại.`;
        setFeedback({ type: 'ok', text: msg });
        onToast(msg, 'success');
        await refreshStatus();
        return;
      }
      if (res.code === 'DESTINATION_CONFLICT') {
        setHasConflict(true);
        setFeedback({
          type: 'err',
          text: 'Phân vùng hiện tại đã có dữ liệu trùng tên. Chọn "Nhập không ghi đè" nếu bạn muốn giữ nguyên dữ liệu hiện tại và lưu bản cũ cạnh bên.',
        });
        return;
      }
      setFeedback({ type: 'err', text: res.error || 'Không thể khôi phục dữ liệu cũ.' });
    } catch {
      setFeedback({ type: 'err', text: 'Lỗi khi khôi phục dữ liệu cũ.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDismiss = async () => {
    const bridge = window.wordnestDesktop?.legacyQuarantine;
    if (!bridge) return;
    setBusyAction('dismiss');
    setFeedback(null);
    try {
      const res = await bridge.dismiss();
      if (res.ok) {
        const msg = 'Đã ẩn thông báo dữ liệu cũ cho tài khoản này.';
        setFeedback({ type: 'ok', text: msg });
        onToast(msg, 'default');
        await refreshStatus();
      } else {
        setFeedback({ type: 'err', text: res.error || 'Không thể ẩn thông báo.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Lỗi khi ẩn thông báo.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeletePermanent = async () => {
    const bridge = window.wordnestDesktop?.legacyQuarantine;
    if (!bridge || !deleteConfirmed) return;
    setBusyAction('delete');
    setFeedback(null);
    try {
      const res = await bridge.deletePermanent({
        confirmed: true,
        confirmPhrase: deletePhrase.trim(),
      });
      if (res.ok) {
        setShowDeleteForm(false);
        setDeleteChecked(false);
        setDeletePhrase('');
        onToast('Đã xóa vĩnh viễn dữ liệu cũ đang cách ly.', 'success');
        await refreshStatus();
      } else {
        setFeedback({ type: 'err', text: res.error || 'Không thể xóa dữ liệu cũ.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Lỗi khi xóa dữ liệu cũ.' });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      data-testid="legacy-quarantine-section"
      className="rounded-2xl border p-4 space-y-3"
      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--gold)' }} />
        <div className="space-y-1 text-xs">
          <div className="font-semibold">Dữ liệu cục bộ từ phiên bản cũ đang được cách ly</div>
          <p style={{ color: 'var(--text3)' }}>
            Hệ thống phát hiện dữ liệu chưa phân vùng từ bản trước ({status.summary.wordCount} từ vựng,{' '}
            {status.summary.pdfCount} tệp PDF, {status.summary.totalFiles} tệp ·{' '}
            {formatBytes(status.summary.totalBytes)}
            {status.summary.hasSecretsFile ? ' · có tệp khóa cũ' : ''}). Dữ liệu được giữ tách biệt để
            bảo vệ quyền riêng tư giữa các tài khoản trên máy này.
          </p>
          {status.dismissed && (
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Bạn đã đánh dấu bỏ qua trên tài khoản này, nhưng vẫn có thể nhận lại hoặc xóa vĩnh viễn bên dưới.
            </p>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className="rounded-xl border px-3 py-2 text-xs"
          style={{
            borderColor: feedback.type === 'ok' ? 'var(--green)' : 'var(--red)',
            color: feedback.type === 'ok' ? 'var(--green-text)' : 'var(--red)',
            backgroundColor: 'var(--card)',
          }}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          data-testid="legacy-quarantine-claim-toggle"
          disabled={busyAction !== null}
          onClick={() => {
            setShowClaimForm((v) => !v);
            setShowDeleteForm(false);
            setFeedback(null);
          }}
          className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border2)',
            color: 'var(--accent-text)',
          }}
        >
          <ArchiveRestore className="w-3.5 h-3.5" />
          Nhận về tài khoản này
        </button>

        {!status.dismissed && (
          <button
            type="button"
            data-testid="legacy-quarantine-dismiss-btn"
            disabled={busyAction !== null}
            onClick={() => void handleDismiss()}
            className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            {busyAction === 'dismiss' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            Không phải của tôi
          </button>
        )}

        <button
          type="button"
          data-testid="legacy-quarantine-delete-toggle"
          disabled={busyAction !== null}
          onClick={() => {
            setShowDeleteForm((v) => !v);
            setShowClaimForm(false);
            setFeedback(null);
          }}
          className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--red)',
          }}
        >
          <Trash2 className="w-3.5 h-3.5" />
          Xóa vĩnh viễn
        </button>
      </div>

      {showClaimForm && (
        <div
          className="rounded-xl border p-3 space-y-2.5 text-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <label className="block space-y-1">
            <span className="font-semibold">
              Nhập lại tên đăng nhập hiện tại để xác nhận quyền sở hữu dữ liệu cũ:
            </span>
            <input
              type="text"
              value={ownerInput}
              onChange={(e) => {
                setOwnerInput(e.target.value);
                setHasConflict(false);
              }}
              placeholder="Nhập đúng tên đăng nhập của bạn"
              autoComplete="off"
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border2)',
                color: 'var(--text)',
              }}
            />
          </label>

          {status.summary.hasSecretsFile && (
            <label className="flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text2)' }}>
              <input
                type="checkbox"
                checked={includeSecrets}
                onChange={(e) => setIncludeSecrets(e.target.checked)}
              />
              <span>Bao gồm cả tệp khóa cá nhân cũ (API key)</span>
            </label>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!ownerConfirmed || busyAction !== null}
              onClick={() => void handleClaim('abort')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {busyAction === 'claim' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Xác nhận nhận dữ liệu
            </button>

            {hasConflict && (
              <button
                type="button"
                disabled={!ownerConfirmed || busyAction !== null}
                onClick={() => void handleClaim('non_destructive_merge')}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border2)',
                  color: 'var(--accent-text)',
                }}
              >
                Nhập không ghi đè (giữ dữ liệu hiện tại)
              </button>
            )}
          </div>
        </div>
      )}

      {showDeleteForm && (
        <div
          className="rounded-xl border p-3 space-y-2.5 text-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--red)' }}
        >
          <p style={{ color: 'var(--red)' }}>
            Thao tác này sẽ xóa vĩnh viễn toàn bộ dữ liệu cũ đang cách ly trên máy này và không thể hoàn tác.
          </p>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={deleteChecked}
              onChange={(e) => setDeleteChecked(e.target.checked)}
            />
            <span>Tôi hiểu dữ liệu cũ sẽ bị xóa vĩnh viễn</span>
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">
              Nhập chính xác cụm từ <code>{DELETE_CONFIRM_PHRASE}</code> để xác nhận:
            </span>
            <input
              type="text"
              value={deletePhrase}
              onChange={(e) => setDeletePhrase(e.target.value)}
              placeholder={DELETE_CONFIRM_PHRASE}
              autoComplete="off"
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border2)',
                color: 'var(--text)',
              }}
            />
          </label>
          <button
            type="button"
            disabled={!deleteConfirmed || busyAction !== null}
            onClick={() => void handleDeletePermanent()}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--red)' }}
          >
            {busyAction === 'delete' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Xóa vĩnh viễn dữ liệu cũ
          </button>
        </div>
      )}
    </section>
  );
}
