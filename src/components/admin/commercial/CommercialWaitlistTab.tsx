'use client';

import React from 'react';
import { Download, Mail } from 'lucide-react';
import type { AdminCommercialDashboard } from '@/lib/admin-commercial.server';
import {
  downloadTextFile,
  escapeCsvCell,
  formatShortTime,
} from './commercial-shared';

interface CommercialWaitlistTabProps {
  waitlist: AdminCommercialDashboard['waitlist'];
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

export function CommercialWaitlistTab({ waitlist, onNotify }: CommercialWaitlistTabProps) {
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

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Mail className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Danh sách chờ ưu đãi Founders ({waitlist.length} email)
          </h3>
          <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
            Xuất file CSV 1 chạm để gửi thông báo mở bán ưu đãi qua Resend hoặc Zalo.
          </p>
        </div>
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

      {waitlist.length === 0 ? (
        <p className="py-8 text-center text-xs" style={{ color: 'var(--text3)' }}>
          Chưa có khách nào đăng ký danh sách chờ.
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
                <th className="py-2 font-semibold">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {waitlist.map((w) => (
                <tr key={w.id}>
                  <td className="py-2 pr-3 font-semibold">{w.email}</td>
                  <td className="py-2 pr-3">{w.fullName || '—'}</td>
                  <td className="py-2 pr-3">{w.targetTrack}</td>
                  <td className="py-2 pr-3">{w.source}</td>
                  <td className="py-2" style={{ color: 'var(--text3)' }}>
                    {formatShortTime(w.createdAt)}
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
