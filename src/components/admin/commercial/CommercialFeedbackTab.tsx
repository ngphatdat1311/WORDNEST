'use client';

import React from 'react';
import { CheckCircle2, Flag, XCircle } from 'lucide-react';
import type { AdminCommercialDashboard } from '@/lib/admin-commercial.server';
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
  const handleUpdateFeedbackStatus = async (id: string, status: 'resolved' | 'dismissed') => {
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
        status === 'resolved' ? 'Đã đánh dấu sửa xong!' : 'Đã bỏ qua phản hồi này.',
        'ok'
      );
      await onReloadDashboard();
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
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Flag className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Hòm thư báo lỗi câu hỏi từ học viên
          </h3>
          <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
            Các câu bị nhiều học viên báo lỗi sẽ tự xếp lên đầu để bạn ưu tiên kiểm tra.
          </p>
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

      {feedback.length === 0 ? (
        <p className="py-8 text-center text-xs" style={{ color: 'var(--text3)' }}>
          Tuyệt vời! Chưa có báo lỗi câu hỏi nào.
        </p>
      ) : (
        <div className="space-y-2.5">
          {feedback.map((fb) => (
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
                        fb.status === 'open' ? 'rgba(245,158,11,0.14)' : 'var(--green-soft)',
                      color: fb.status === 'open' ? '#B45309' : 'var(--green-text)',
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
              {fb.status === 'open' && (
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
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
