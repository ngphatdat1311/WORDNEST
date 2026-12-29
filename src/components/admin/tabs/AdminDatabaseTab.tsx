'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, RotateCcw, Save, Search, Upload } from 'lucide-react';
import { formatBytes } from '@/lib/format';
import { AdminReasonConfirmDialog } from '../AdminReasonConfirmDialog';
import {
  formatDateTime,
  type AdminShowToast,
  type AdminUserRow,
} from './admin-types';

interface AdminDatabaseTabProps {
  allUsers: AdminUserRow[];
  selectedUserId: string;
  canMutateDatabase?: boolean;
  onSelectUserId: (userId: string) => void;
  onRefreshAll: () => Promise<void>;
  showToast: AdminShowToast;
}

export function AdminDatabaseTab({
  allUsers,
  selectedUserId,
  canMutateDatabase = true,
  onSelectUserId,
  onRefreshAll,
  showToast,
}: AdminDatabaseTabProps) {
  const [jsonLoading, setJsonLoading] = useState(false);
  const [jsonSaving, setJsonSaving] = useState(false);
  const [jsonEditorText, setJsonEditorText] = useState('');
  const [jsonMeta, setJsonMeta] = useState<{
    updatedAt: string | null;
    payloadBytes: number;
  } | null>(null);
  const [pendingDbAction, setPendingDbAction] = useState<'save' | 'reset' | null>(null);
  const [pendingParsedJson, setPendingParsedJson] = useState<unknown>(null);
  const [userFilterQuery, setUserFilterQuery] = useState('');
  const fileImportRef = useRef<HTMLInputElement | null>(null);

  const selectedUser = allUsers.find((u) => u.id === selectedUserId) || null;
  const filteredDbUsers = useMemo(() => {
    const q = userFilterQuery.trim().toLowerCase();
    if (!q) return allUsers;
    const matched = allUsers.filter((u) => {
      const hay = `${u.displayName} ${u.username} ${u.email || ''} ${u.id}`.toLowerCase();
      return hay.includes(q);
    });
    if (selectedUser && !matched.some((u) => u.id === selectedUser.id)) {
      return [selectedUser, ...matched];
    }
    return matched;
  }, [allUsers, selectedUser, userFilterQuery]);

  useEffect(() => {
    if (!selectedUserId) return;
    let active = true;
    void fetch(`/api/admin/users/${encodeURIComponent(selectedUserId)}/data`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          payload?: unknown;
          updatedAt?: string | null;
          stats?: { payloadBytes: number };
          error?: string;
        };
        if (!active) return;
        if (!res.ok) throw new Error(data.error || 'Không thể đọc dữ liệu người dùng.');
        setJsonEditorText(
          data.payload
            ? JSON.stringify(data.payload, null, 2)
            : JSON.stringify({ words: [], examHistory: [] }, null, 2)
        );
        setJsonMeta({
          updatedAt: data.updatedAt || null,
          payloadBytes: data.stats?.payloadBytes || 0,
        });
      })
      .catch((err) => {
        if (!active) return;
        showToast(err instanceof Error ? err.message : 'Lỗi đọc JSON từ DB.', 'error');
      })
      .finally(() => {
        if (active) setJsonLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedUserId, showToast]);

  const handleRequestSaveUserJson = () => {
    if (!selectedUserId) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonEditorText);
    } catch {
      showToast('Cú pháp JSON không hợp lệ. Vui lòng kiểm tra lại trước khi lưu.', 'error');
      return;
    }
    setPendingParsedJson(parsed);
    setPendingDbAction('save');
  };

  const executeDbMutation = async (reason: string, idempotencyKey: string) => {
    if (!selectedUserId || !pendingDbAction) return;
    setJsonSaving(true);
    try {
      if (pendingDbAction === 'save') {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(selectedUserId)}/data`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({ payload: pendingParsedJson, reason }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Không thể lưu JSON vào DB.');
        showToast('Đã ghi dữ liệu mới vào Database thành công!', 'success');
        setPendingDbAction(null);
        await onRefreshAll();
      } else {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(selectedUserId)}/data`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({ reason }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Không thể reset dữ liệu.');
        showToast('Đã đặt lại dữ liệu DB của tài khoản này.', 'success');
        setJsonEditorText(JSON.stringify({ words: [], examHistory: [] }, null, 2));
        setPendingDbAction(null);
        await onRefreshAll();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật dữ liệu DB.', 'error');
    } finally {
      setJsonSaving(false);
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      setJsonEditorText(JSON.stringify(parsed, null, 2));
      showToast('Đã nạp file JSON vào trình chỉnh sửa. Bấm "Lưu vào DB" để áp dụng.', 'default');
    } catch {
      showToast('File chọn không phải JSON hợp lệ.', 'error');
    }
  };

  const handleDownloadUserJson = () => {
    const target = allUsers.find((u) => u.id === selectedUserId);
    const blob = new Blob([jsonEditorText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-${target?.username || 'user'}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Full DB Snapshot Backup Bar */}
      <div
        className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div>
          <div className="text-sm font-semibold">Sao lưu toàn bộ cơ sở dữ liệu hệ thống</div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
            {canMutateDatabase
              ? `Tải 1 file JSON duy nhất chứa toàn bộ ${allUsers.length} tài khoản và tiến độ học để lưu trữ an toàn.`
              : 'Chế độ chỉ đọc: chỉ Chủ hệ thống mới được xuất toàn bộ DB hoặc chỉnh sửa/đặt lại dữ liệu học.'}
          </p>
        </div>
        {canMutateDatabase && (
          <a
            href="/api/admin/export-all"
            className="self-start sm:self-auto px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-90 shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Tải bản sao lưu toàn hệ thống (.json)
          </a>
        )}
      </div>

      {/* Per-Account Inspector & Editor */}
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2.5 flex-1 min-w-[260px]">
            <div className="space-y-1 sm:w-56">
              <label
                htmlFor="admin-db-user-search"
                className="block text-[11px] font-semibold"
                style={{ color: 'var(--text3)' }}
              >
                Lọc nhanh tài khoản ({filteredDbUsers.length}/{allUsers.length})
              </label>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text3)' }}
                />
                <input
                  id="admin-db-user-search"
                  data-testid="admin-db-user-search"
                  type="search"
                  value={userFilterQuery}
                  onChange={(e) => setUserFilterQuery(e.target.value)}
                  placeholder="Tên, @username, email..."
                  className="w-full h-9 pl-8 pr-2.5 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>
            </div>
            <div className="space-y-1 flex-1 min-w-[220px]">
              <label
                htmlFor="admin-db-user-select"
                className="block text-[11px] font-semibold"
                style={{ color: 'var(--text3)' }}
              >
                Tài khoản đang xem
              </label>
              <select
                id="admin-db-user-select"
                value={selectedUserId}
                onChange={(e) => {
                  setJsonLoading(true);
                  onSelectUserId(e.target.value);
                }}
                className="w-full h-9 px-3 rounded-xl border text-xs font-semibold outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {filteredDbUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.displayName} (@{u.username} · {u.role === 'admin' ? 'Admin' : 'Học viên'}) —{' '}
                    {u.stats.wordsCount} từ, {u.stats.examsCount} đề
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={fileImportRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            {canMutateDatabase && (
              <button
                type="button"
                onClick={() => fileImportRef.current?.click()}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Upload className="w-3.5 h-3.5" />
                Nạp JSON
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadUserJson}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              <Download className="w-3.5 h-3.5" />
              Tải JSON
            </button>
            {canMutateDatabase && (
              <>
                <button
                  type="button"
                  onClick={() => setPendingDbAction('reset')}
                  className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset tiến độ
                </button>
                <button
                  type="button"
                  disabled={jsonSaving || jsonLoading}
                  onClick={handleRequestSaveUserJson}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {jsonSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Lưu vào DB
                </button>
              </>
            )}
          </div>
        </div>

        {selectedUser && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Từ vựng SRS', value: `${selectedUser.stats.wordsCount} từ` },
              { label: 'Bài thi đã nộp', value: `${selectedUser.stats.examsCount} đề` },
              { label: 'Chuỗi Streak', value: `${selectedUser.stats.streakCount} ngày` },
              {
                label: 'Dung lượng bản ghi',
                value: formatBytes(jsonMeta?.payloadBytes || selectedUser.stats.payloadBytes),
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border px-3 py-2.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div
                  className="text-[10px] font-semibold uppercase tracking-wide"
                  style={{ color: 'var(--text3)' }}
                >
                  {stat.label}
                </div>
                <div className="text-sm font-bold mt-0.5 tabular-nums">{stat.value}</div>
              </div>
            ))}
          </div>
        )}

        {selectedUser && (
          <div
            className="text-[11px] flex items-center gap-3 flex-wrap"
            style={{ color: 'var(--text3)' }}
          >
            <span>
              User ID: <code className="font-mono">{selectedUser.id}</code>
            </span>
            <span>·</span>
            <span>
              Cập nhật gần nhất: {formatDateTime(jsonMeta?.updatedAt || selectedUser.stats.syncedAt)}
            </span>
          </div>
        )}

        {jsonLoading ? (
          <div
            className="py-12 flex items-center justify-center gap-2 text-xs"
            style={{ color: 'var(--text3)' }}
          >
            <Loader2 className="w-4 h-4 animate-spin" /> Đang tải bản ghi JSON...
          </div>
        ) : (
          <textarea
            data-testid="admin-json-editor"
            readOnly={!canMutateDatabase}
            value={jsonEditorText}
            onChange={(e) => setJsonEditorText(e.target.value)}
            spellCheck={false}
            rows={16}
            className="w-full rounded-xl border p-3.5 font-mono text-xs leading-relaxed outline-none resize-y"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        )}
      </div>

      <AdminReasonConfirmDialog
        open={Boolean(pendingDbAction)}
        title={
          pendingDbAction === 'reset'
            ? `Đặt lại toàn bộ dữ liệu học của @${selectedUser?.username || selectedUserId}?`
            : `Ghi đè dữ liệu tiến độ của @${selectedUser?.username || selectedUserId}?`
        }
        description={
          pendingDbAction === 'reset'
            ? 'Thao tác này sẽ xóa sạch toàn bộ từ vựng, lịch sử thi và tiến độ đang lưu trên máy chủ của tài khoản này.'
            : 'Dữ liệu JSON mới sẽ thay thế bản ghi tiến độ hiện tại trên máy chủ.'
        }
        variant={pendingDbAction === 'reset' ? 'danger' : 'warning'}
        confirmLabel={pendingDbAction === 'reset' ? 'Đặt lại tiến độ' : 'Ghi vào DB'}
        reasonPlaceholder="Ví dụ: Khôi phục bản sao lưu theo yêu cầu học viên..."
        loading={jsonSaving}
        testId="admin-db-mutation-confirm"
        onCancel={() => setPendingDbAction(null)}
        onConfirm={executeDbMutation}
      />
    </div>
  );
}
