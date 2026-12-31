'use client';

import React, { useMemo, useState } from 'react';
import { Download, Loader2, Mail, Search, Send, Trash2 } from 'lucide-react';
import type { AdminCommercialDashboard } from '@/lib/admin-commercial.server';
import { broadcastAdminLiveSync } from '../admin-live-sync';
import {
  downloadTextFile,
  escapeCsvCell,
  formatShortTime,
} from './commercial-shared';

interface CommercialWaitlistTabProps {
  waitlist: AdminCommercialDashboard['waitlist'];
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onReloadDashboard?: () => Promise<void>;
}

export function CommercialWaitlistTab({
  waitlist,
  onNotify,
  onReloadDashboard,
}: CommercialWaitlistTabProps) {
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showEmailPanel, setShowEmailPanel] = useState(false);
  const [subject, setSubject] = useState('WordNest chính thức mở bán ưu đãi Founders!');
  const [message, setMessage] = useState(
    'Cảm ơn bạn đã đăng ký danh sách chờ WordNest. Ưu đãi Early-Bird dành riêng cho thành viên Founders đã chính thức mở hôm nay!'
  );
  const [couponCode, setCouponCode] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [sendingMode, setSendingMode] = useState<'test' | 'broadcast' | null>(null);

  const filteredWaitlist = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return waitlist;
    return waitlist.filter((w) =>
      `${w.email} ${w.fullName || ''} ${w.targetTrack} ${w.source}`.toLowerCase().includes(q)
    );
  }, [waitlist, search]);

  const handleExportWaitlistCsv = () => {
    const rows = [
      ['Email', 'Họ tên', 'Mục tiêu TOEIC', 'Nguồn', 'Ngày đăng ký']
        .map(escapeCsvCell)
        .join(','),
      ...waitlist.map((w) =>
        [w.email, w.fullName, w.targetTrack, w.source, w.createdAt]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    downloadTextFile(
      `wordnest-waitlist-${new Date().toISOString().slice(0, 10)}.csv`,
      `\uFEFF${rows.join('\n')}`
    );
    onNotify(`Đã tải xuống danh sách ${waitlist.length} email Waitlist!`, 'ok');
  };

  const handleDeleteEntry = async (id: string, email: string) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Xóa email "${email}" khỏi danh sách chờ?`)
    ) {
      return;
    }
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/commercial/waitlist?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể xóa email này.', 'err');
        return;
      }
      onNotify(`Đã xóa ${email} khỏi danh sách chờ.`, 'ok');
      broadcastAdminLiveSync('commercial', 'commercial-delete-waitlist');
      await onReloadDashboard?.();
    } catch {
      onNotify('Lỗi mạng khi xóa email Waitlist.', 'err');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSendWaitlistEmail = async (mode: 'test' | 'broadcast') => {
    if (mode === 'broadcast') {
      const count = Math.min(filteredWaitlist.length, 50);
      if (count === 0) {
        onNotify('Không có người nhận nào để gửi.', 'err');
        return;
      }
      if (
        typeof window !== 'undefined' &&
        !window.confirm(
          `Xác nhận gửi email thông báo tới ${count} người đầu tiên trong danh sách đang lọc?`
        )
      ) {
        return;
      }
    }
    setSendingMode(mode);
    try {
      const res = await fetch('/api/admin/commercial/waitlist/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          testEmail: testEmail.trim() || undefined,
          ids: mode === 'broadcast' ? filteredWaitlist.slice(0, 50).map((w) => w.id) : undefined,
          subject,
          message,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể gửi email thông báo.', 'err');
        return;
      }
      onNotify(data.message || 'Đã gửi email thành công!', 'ok');
      broadcastAdminLiveSync('commercial', 'commercial-notify-waitlist');
    } catch {
      onNotify('Lỗi kết nối mạng khi gửi email Waitlist.', 'err');
    } finally {
      setSendingMode(null);
    }
  };

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Mail className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Danh sách chờ ưu đãi Founders ({filteredWaitlist.length}
            {search.trim() ? ` / ${waitlist.length}` : ''} email)
          </h3>
          <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
            Tìm kiếm, dọn email rác, xuất CSV hoặc gửi thẳng thông báo mở bán qua Resend.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="admin-toggle-waitlist-email-btn"
            onClick={() => setShowEmailPanel((v) => !v)}
            className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Send className="w-3.5 h-3.5" />
            {showEmailPanel ? 'Ẩn khung gửi mail' : 'Gửi email mở bán'}
          </button>
          <button
            type="button"
            data-testid="admin-export-waitlist-btn"
            onClick={handleExportWaitlistCsv}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Xuất file CSV
          </button>
        </div>
      </div>

      {showEmailPanel && (
        <div
          data-testid="admin-waitlist-email-panel"
          className="rounded-xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                Tiêu đề email
              </label>
              <input
                type="text"
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                Mã ưu đãi đính kèm (tùy chọn)
              </label>
              <input
                type="text"
                maxLength={32}
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="VD: FOUNDER300"
                className="w-full h-9 px-3 rounded-xl border text-xs font-mono outline-none"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Nội dung thông báo
            </label>
            <textarea
              rows={3}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none resize-y"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Email của bạn để nhận thư thử trước..."
                className="flex-1 h-9 px-3 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
              <button
                type="button"
                disabled={Boolean(sendingMode)}
                onClick={() => void handleSendWaitlistEmail('test')}
                className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {sendingMode === 'test' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Gửi thử
              </button>
            </div>
            <button
              type="button"
              disabled={Boolean(sendingMode) || filteredWaitlist.length === 0}
              onClick={() => void handleSendWaitlistEmail('broadcast')}
              className="h-9 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {sendingMode === 'broadcast' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Gửi hàng loạt (tối đa {Math.min(filteredWaitlist.length, 50)} người)
            </button>
          </div>
        </div>
      )}

      {waitlist.length > 0 && (
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text3)' }}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm email, họ tên, nguồn..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
      )}

      {filteredWaitlist.length === 0 ? (
        <p className="py-8 text-center text-xs" style={{ color: 'var(--text3)' }}>
          {waitlist.length === 0
            ? 'Chưa có khách nào đăng ký danh sách chờ.'
            : 'Không tìm thấy email nào khớp từ khóa.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}>
                <th className="py-2 pr-3 font-semibold">Email</th>
                <th className="py-2 pr-3 font-semibold">Họ tên</th>
                <th className="py-2 pr-3 font-semibold">Mục tiêu</th>
                <th className="py-2 pr-3 font-semibold">Nguồn</th>
                <th className="py-2 pr-3 font-semibold">Thời gian</th>
                <th className="py-2 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {filteredWaitlist.map((w) => (
                <tr key={w.id}>
                  <td className="py-2 pr-3 font-semibold">{w.email}</td>
                  <td className="py-2 pr-3">{w.fullName || '—'}</td>
                  <td className="py-2 pr-3">{w.targetTrack}</td>
                  <td className="py-2 pr-3">{w.source}</td>
                  <td className="py-2 pr-3" style={{ color: 'var(--text3)' }}>
                    {formatShortTime(w.createdAt)}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      disabled={deletingId === w.id}
                      onClick={() => void handleDeleteEntry(w.id, w.email)}
                      className="px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
                    >
                      <Trash2 className="w-3 h-3" />
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
