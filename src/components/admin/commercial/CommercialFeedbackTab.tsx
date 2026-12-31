'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Flag, RotateCcw, XCircle } from 'lucide-react';
import type { AdminCommercialDashboard } from '@/lib/admin-commercial.server';
import { broadcastAdminLiveSync } from '../admin-live-sync';
import { formatShortTime, REASON_LABELS_VI } from './commercial-shared';

interface CommercialFeedbackTabProps {
  feedback: AdminCommercialDashboard['feedback'];
  feedbackHotspots: AdminCommercialDashboard['feedbackHotspots'];
  busyAction: string | null;
  setBusyAction: (action: string | null) => void;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onReloadDashboard: () => Promise<void>;
}

export function CommercialFeedbackTab({
  feedback,
  feedbackHotspots,
  busyAction,
  setBusyAction,
  onNotify,
  onReloadDashboard,
}: CommercialFeedbackTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved' | 'dismissed'>('all');

  const counts = useMemo(
    () => ({
      all: feedback.length,
      open: feedback.filter((f) => f.status === 'open').length,
      resolved: feedback.filter((f) => f.status === 'resolved').length,
      dismissed: feedback.filter((f) => f.status === 'dismissed').length,
    }),
    [feedback]
  );

  const filteredFeedback = useMemo(() => {
    if (statusFilter === 'all') return feedback;
    return feedback.filter((f) => f.status === statusFilter);
  }, [feedback, statusFilter]);

  const handleUpdateFeedbackStatus = async (
    id: string,
    status: 'open' | 'resolved' | 'dismissed'
  ) => {
    setBusyAction(`fb:${id}`);
    try {
      const res = await fetch('/api/admin/commercial/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) {
        onNotify('Không thể cập nhật trạng thái báo lỗi.', 'err');
        return;
      }
      onNotify(
        status === 'resolved'
          ? 'Đã đánh dấu sửa xong!'
          : status === 'open'
            ? 'Đã mở lại phản hồi này.'
            : 'Đã bỏ qua phản hồi này.',
        'ok'
      );
      broadcastAdminLiveSync('commercial', 'commercial-update-feedback');
      await onReloadDashboard();
    } catch {
      onNotify('Lỗi kết nối mạng khi cập nhật trạng thái báo lỗi.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const openHotspots = feedbackHotspots.filter((h) => h.openCount > 0);

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Flag className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Hòm thư báo lỗi câu hỏi từ học viên
          </h3>
          <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
            Các câu bị nhiều học viên báo lỗi sẽ tự xếp lên đầu để bạn ưu tiên kiểm tra.
          </p>
        </div>
        <div
          data-testid="admin-feedback-status-filter"
          className="inline-flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'all', label: `Tất cả (${counts.all})` },
              { id: 'open', label: `Chờ xử lý (${counts.open})` },
              { id: 'resolved', label: `Đã sửa (${counts.resolved})` },
              { id: 'dismissed', label: `Đã bỏ qua (${counts.dismissed})` },
            ] as const
          ).map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {openHotspots.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {openHotspots.slice(0, 6).map((h) => (
            <span
              key={h.key}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
                color: 'var(--accent-text)',
              }}
            >
              {h.examTitle || h.examId} · Câu {h.questionNumber} ({h.openCount} lượt báo)
            </span>
          ))}
        </div>
      )}

      {filteredFeedback.length === 0 ? (
        <p className="py-8 text-center text-xs" style={{ color: 'var(--text3)' }}>
          {feedback.length === 0
            ? 'Tuyệt vời! Chưa có báo lỗi câu hỏi nào.'
            : 'Không có báo lỗi nào ở trạng thái này.'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {filteredFeedback.map((fb) => (
            <div
              key={fb.id}
              className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold">
                    {fb.examTitle || fb.examId} · Câu {fb.questionNumber}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {REASON_LABELS_VI[fb.reason] || fb.reason}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                    style={{
                      backgroundColor:
                        fb.status === 'open'
                          ? 'var(--amber-soft)'
                          : fb.status === 'resolved'
                            ? 'var(--green-soft)'
                            : 'var(--bg2)',
                      color:
                        fb.status === 'open'
                          ? 'var(--amber-text)'
                          : fb.status === 'resolved'
                            ? 'var(--green-text)'
                            : 'var(--text3)',
                    }}
                  >
                    {fb.status === 'open'
                      ? 'Chờ xử lý'
                      : fb.status === 'resolved'
                        ? 'Đã sửa'
                        : 'Đã bỏ qua'}
                  </span>
                </div>
                {fb.note && <p className="text-xs leading-snug">{fb.note}</p>}
                <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                  Gửi bởi @{fb.username} · {formatShortTime(fb.createdAt)}
                </div>
              </div>
              {fb.status === 'open' ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyAction === `fb:${fb.id}`}
                    onClick={() => void handleUpdateFeedbackStatus(fb.id, 'resolved')}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--green)' }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Đã sửa xong
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === `fb:${fb.id}`}
                    onClick={() => void handleUpdateFeedbackStatus(fb.id, 'dismissed')}
                    className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text3)',
                    }}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Bỏ qua
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busyAction === `fb:${fb.id}`}
                  onClick={() => void handleUpdateFeedbackStatus(fb.id, 'open')}
                  className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text2)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Mở lại
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
