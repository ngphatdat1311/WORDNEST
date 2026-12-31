'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { CHAT_REPORT_REASON_LABELS, type ChatReportDTO } from '@/lib/chat-types';
import { formatRelativeTimeVi } from './chat-formatters';

export interface AdminChatReportsPanelProps {
  reports: ChatReportDTO[];
  loading: boolean;
  updatingReportId: string | null;
  onClose: () => void;
  onUpdateStatus: (reportId: string, status: 'open' | 'reviewed' | 'dismissed') => void;
}

export function AdminChatReportsPanel({
  reports,
  loading,
  updatingReportId,
  onClose,
  onUpdateStatus,
}: AdminChatReportsPanelProps) {
  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-3 min-h-[420px]"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      data-testid="admin-chat-reports-panel"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Báo cáo vi phạm trong Tin nhắn</h2>
          <p className="text-xs" style={{ color: 'var(--text3)' }}>
            Danh sách báo cáo do người học gửi lên hệ thống để Admin rà soát
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border)',
            color: 'var(--text2)',
          }}
        >
          Quay lại hộp thư
        </button>
      </div>
      {loading ? (
        <div
          className="py-10 flex items-center justify-center gap-2 text-xs"
          style={{ color: 'var(--text3)' }}
        >
          <Loader2 className="w-4 h-4 animate-spin" />
          Đang tải danh sách báo cáo...
        </div>
      ) : reports.length === 0 ? (
        <div className="py-10 text-center text-xs" style={{ color: 'var(--text3)' }}>
          Hiện chưa có báo cáo vi phạm nào.
        </div>
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <div
              key={r.id}
              data-testid={`admin-report-item-${r.id}`}
              className="p-3.5 rounded-xl border flex flex-col md:flex-row md:items-start md:justify-between gap-3 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    {r.reporterDisplayName || r.reporterId} báo cáo{' '}
                    <span style={{ color: 'var(--red)' }}>
                      {r.reportedDisplayName || r.reportedUserId}
                    </span>
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                    style={{
                      backgroundColor:
                        r.status === 'open'
                          ? 'var(--amber-soft)'
                          : r.status === 'reviewed'
                            ? 'var(--green-soft)'
                            : 'var(--bg2)',
                      color:
                        r.status === 'open'
                          ? 'var(--amber-text)'
                          : r.status === 'reviewed'
                            ? 'var(--green-text)'
                            : 'var(--text3)',
                    }}
                  >
                    {r.status === 'open'
                      ? 'Chờ xử lý'
                      : r.status === 'reviewed'
                        ? 'Đã xử lý'
                        : 'Bỏ qua'}
                  </span>
                  <span style={{ color: 'var(--text3)' }}>
                    {formatRelativeTimeVi(r.createdAt)}
                  </span>
                </div>
                <div className="font-medium" style={{ color: 'var(--accent-text)' }}>
                  Lý do: {CHAT_REPORT_REASON_LABELS[r.reason] || r.reason}
                </div>
                {r.note && (
                  <div style={{ color: 'var(--text2)' }}>Ghi chú: {r.note}</div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 md:pt-0.5">
                {r.status !== 'reviewed' && (
                  <button
                    type="button"
                    data-testid={`report-mark-reviewed-${r.id}`}
                    disabled={updatingReportId === r.id}
                    onClick={() => onUpdateStatus(r.id, 'reviewed')}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: 'var(--green)' }}
                  >
                    Đánh dấu đã xử lý
                  </button>
                )}
                {r.status !== 'dismissed' && (
                  <button
                    type="button"
                    data-testid={`report-mark-dismissed-${r.id}`}
                    disabled={updatingReportId === r.id}
                    onClick={() => onUpdateStatus(r.id, 'dismissed')}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                  >
                    Bỏ qua
                  </button>
                )}
                {r.status !== 'open' && (
                  <button
                    type="button"
                    disabled={updatingReportId === r.id}
                    onClick={() => onUpdateStatus(r.id, 'open')}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text3)',
                    }}
                  >
                    Mở lại
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
