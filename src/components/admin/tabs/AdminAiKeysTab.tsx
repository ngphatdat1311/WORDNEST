'use client';

import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui';
import type { PublicAiKey } from '@/lib/gemini-key-pool.server';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { AdminReasonConfirmDialog } from '../AdminReasonConfirmDialog';
import { formatDateTime, type AdminShowToast } from './admin-types';

interface AdminAiKeysTabProps {
  aiKeys: PublicAiKey[];
  setAiKeys: React.Dispatch<React.SetStateAction<PublicAiKey[]>>;
  onRefreshAll: () => Promise<void>;
  showToast: AdminShowToast;
}

export function AdminAiKeysTab({
  aiKeys,
  setAiKeys,
  onRefreshAll,
  showToast,
}: AdminAiKeysTabProps) {
  const [checkingKeys, setCheckingKeys] = useState(false);
  const [checkingSingleKeyId, setCheckingSingleKeyId] = useState<string | null>(null);
  const [showAddKeyModal, setShowAddKeyModal] = useState(false);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [newKeySecret, setNewKeySecret] = useState('');
  const [addingKey, setAddingKey] = useState(false);
  const [pendingDeleteKey, setPendingDeleteKey] = useState<PublicAiKey | null>(null);
  const [deletingKey, setDeletingKey] = useState(false);
  const addKeyDialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(showAddKeyModal, addKeyDialogRef);
  useModalEscape(showAddKeyModal, () => setShowAddKeyModal(false));

  const handleCheckAllAiKeys = async () => {
    setCheckingKeys(true);
    try {
      const res = await fetch('/api/admin/ai-keys/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        keys?: PublicAiKey[];
        healthyCount?: number;
        checkedCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Không thể kiểm tra Gemini Keys.');
      if (Array.isArray(data.keys)) setAiKeys(data.keys);
      showToast(
        `Đã kiểm tra xong: ${data.healthyCount ?? 0}/${data.checkedCount ?? 0} Gemini Pro Key hoạt động tốt!`,
        'success'
      );
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kiểm tra Gemini Key.', 'error');
    } finally {
      setCheckingKeys(false);
    }
  };

  const handleCheckSingleAiKey = async (id: string) => {
    setCheckingSingleKeyId(id);
    try {
      const res = await fetch('/api/admin/ai-keys/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json()) as { keys?: PublicAiKey[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể kiểm tra Key này.');
      if (Array.isArray(data.keys)) setAiKeys(data.keys);
      showToast('Đã cập nhật trạng thái trực tiếp của Key.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kiểm tra Key.', 'error');
    } finally {
      setCheckingSingleKeyId(null);
    }
  };

  const handleAddAiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingKey(true);
    try {
      const res = await fetch('/api/admin/ai-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: newKeyLabel || `Gemini Pro #${aiKeys.length + 1}`,
          apiKey: newKeySecret,
        }),
      });
      const data = (await res.json()) as { key?: PublicAiKey; error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể thêm Key mới.');
      showToast(
        data.key?.lastStatus === 'ok'
          ? `Đã thêm "${data.key.label}" — kiểm tra live thành công (${data.key.lastLatencyMs}ms)!`
          : `Đã thêm "${data.key?.label || 'Key mới'}" (trạng thái: ${data.key?.lastStatus || 'unknown'}).`,
        data.key?.lastStatus === 'ok' ? 'success' : 'default'
      );
      setShowAddKeyModal(false);
      setNewKeyLabel('');
      setNewKeySecret('');
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi thêm Gemini Key.', 'error');
    } finally {
      setAddingKey(false);
    }
  };

  const handleToggleAiKey = async (k: PublicAiKey) => {
    try {
      const res = await fetch(`/api/admin/ai-keys/${encodeURIComponent(k.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !k.enabled }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể đổi trạng thái Key.');
      showToast(k.enabled ? `Đã tạm tắt ${k.label}.` : `Đã bật lại ${k.label}.`, 'success');
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật Key.', 'error');
    }
  };

  const executeDeleteAiKey = async (reason: string, idempotencyKey: string) => {
    if (!pendingDeleteKey) return;
    const k = pendingDeleteKey;
    setDeletingKey(true);
    try {
      const res = await fetch(`/api/admin/ai-keys/${encodeURIComponent(k.id)}`, {
        method: 'DELETE',
        headers: {
          'Idempotency-Key': idempotencyKey,
          'X-Admin-Reason': reason,
        },
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể xóa Key.');
      showToast(`Đã xóa ${k.label}.`, 'success');
      setPendingDeleteKey(null);
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa Key.', 'error');
    } finally {
      setDeletingKey(false);
    }
  };

  return (
    <>
      <div
        data-testid="admin-ai-keys-panel"
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="p-4 sm:p-5 border-b flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 className="font-semibold text-sm inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Cụm Gemini Pro API Key Dùng Chung ({aiKeys.filter((k) => k.enabled).length}/
              {aiKeys.length} đang bật)
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Tất cả học viên dùng chung và tự động xoay vòng qua các key đang bật (tự chuyển dự
              phòng khi chạm hạn mức).
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={aiKeys.length === 0}
              loading={checkingKeys}
              onClick={() => void handleCheckAllAiKeys()}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              style={{ backgroundColor: 'var(--bg)' }}
            >
              {checkingKeys ? 'Đang kiểm tra...' : 'Kiểm tra toàn bộ Key'}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setShowAddKeyModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Thêm Key mới
            </Button>
          </div>
        </div>

        {aiKeys.length === 0 ? (
          <div className="py-12 text-center text-xs" style={{ color: 'var(--text3)' }}>
            Chưa có Gemini API Key nào trong kho dùng chung. Bấm &ldquo;Thêm Key mới&rdquo; để nạp
            ngay.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {aiKeys.map((k) => {
              const isCheckingThis = checkingSingleKeyId === k.id || checkingKeys;
              const statusBadge =
                k.lastStatus === 'ok'
                  ? {
                      label: `✓ Hoạt động${k.lastLatencyMs ? ` · ${k.lastLatencyMs}ms` : ''}`,
                      bg: 'var(--green-soft)',
                      color: 'var(--green-text)',
                    }
                  : k.lastStatus === 'rate_limited'
                    ? { label: '⚠ Hết hạn mức (429)', bg: 'var(--amber-soft)', color: 'var(--amber-text)' }
                    : k.lastStatus === 'invalid' || k.lastStatus === 'error'
                      ? { label: '✕ Key lỗi / Hết hạn', bg: 'var(--red-soft)', color: 'var(--red-text)' }
                      : { label: 'Chưa kiểm tra', bg: 'var(--bg2)', color: 'var(--text3)' };
              return (
                <div
                  key={k.id}
                  data-testid={`admin-ai-key-${k.id}`}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border)', opacity: k.enabled ? 1 : 0.6 }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">{k.label}</span>
                      <code
                        className="text-xs px-2 py-0.5 rounded-md font-mono"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                      >
                        {k.maskedKey}
                      </code>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: statusBadge.bg, color: statusBadge.color }}
                      >
                        {statusBadge.label}
                      </span>
                      {!k.enabled && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                        >
                          Đang tắt
                        </span>
                      )}
                    </div>
                    <div
                      className="text-[11px] flex items-center gap-3 flex-wrap"
                      style={{ color: 'var(--text3)' }}
                    >
                      <span>Định dạng: {k.keyFormat}</span>
                      <span>·</span>
                      <span>Kiểm tra gần nhất: {formatDateTime(k.lastCheckedAt)}</span>
                      {k.lastError && (
                        <>
                          <span>·</span>
                          <span style={{ color: 'var(--red)' }}>{k.lastError.slice(0, 90)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={isCheckingThis}
                      onClick={() => void handleCheckSingleAiKey(k.id)}
                      leftIcon={<RefreshCw className="w-3 h-3" />}
                      style={{ backgroundColor: 'var(--bg)' }}
                    >
                      Test
                    </Button>
                    {k.source === 'database' && (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleToggleAiKey(k)}
                          style={{ backgroundColor: 'var(--bg)', color: 'var(--text2)' }}
                        >
                          {k.enabled ? 'Tắt' : 'Bật'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => setPendingDeleteKey(k)}
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
                          aria-label={`Xóa ${k.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Gemini AI Key Modal (Portaled with Admin Console Zone) */}
      {showAddKeyModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-zone="admin"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-add-key-modal-title"
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-xs"
            style={{ backgroundColor: 'var(--backdrop)', color: 'var(--text)' }}
            onClick={() => setShowAddKeyModal(false)}
          >
            <div
              ref={addKeyDialogRef}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="admin-add-key-modal-title" className="font-sans tracking-tight text-lg font-bold">
                  Thêm Gemini Pro API Key
                </h2>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => setShowAddKeyModal(false)}
                  style={{ backgroundColor: 'var(--bg)' }}
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <form onSubmit={handleAddAiKey} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Tên gợi nhớ</label>
                  <input
                    type="text"
                    value={newKeyLabel}
                    onChange={(e) => setNewKeyLabel(e.target.value)}
                    placeholder={`Ví dụ: Gemini Pro #${aiKeys.length + 1}`}
                    className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Gemini API Key (AQ.... hoặc AIza...)
                  </label>
                  <input
                    type="password"
                    required
                    value={newKeySecret}
                    onChange={(e) => setNewKeySecret(e.target.value)}
                    placeholder="Dán API Key từ Google AI Studio"
                    className="w-full h-10 px-3 rounded-xl border text-sm font-mono outline-none"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                <div className="wn-modal-footer pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => setShowAddKeyModal(false)}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={addingKey}
                  >
                    {addingKey ? 'Đang lưu & kiểm tra...' : 'Lưu & Kiểm tra ngay'}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <AdminReasonConfirmDialog
        open={Boolean(pendingDeleteKey)}
        variant="danger"
        title={`Xóa khóa "${pendingDeleteKey?.label || ''}" khỏi kho dùng chung?`}
        description={`Khóa ${pendingDeleteKey?.maskedKey || ''} sẽ bị gỡ khỏi vòng xoay Cô My ngay lập tức và không thể hoàn tác.`}
        confirmLabel="Xác nhận xóa khóa"
        reasonPlaceholder="Ví dụ: Khóa hết hạn mức / thu hồi key cũ sau khi xoay vòng..."
        loading={deletingKey}
        testId="admin-delete-ai-key-confirm"
        onCancel={() => setPendingDeleteKey(null)}
        onConfirm={executeDeleteAiKey}
      />
    </>
  );
}
