'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { captureClientError } from '@/lib/observability.client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[WordNest GlobalError]', error);
    try {
      captureClientError(error, {
        boundary: 'route-error',
        ...(error?.digest ? { digest: String(error.digest) } : {}),
      });
    } catch {
      // Never allow observability reporting to cause a secondary crash
    }
  }, [error]);

  return (
    <div className="min-h-dvh flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-warm-card rounded-3xl p-8 text-center space-y-4">
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red-text)' }}
        >
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="font-serif-display text-xl font-semibold">WordNest vừa gặp sự cố</h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
          Đã có lỗi bất ngờ xảy ra trong phiên hiển thị. Toàn bộ từ vựng và tiến độ học của bạn vẫn được lưu an toàn.
        </p>
        {error?.digest && (
          <p className="text-[11px] font-mono" style={{ color: 'var(--text3)' }}>
            Mã sự cố: {error.digest}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Thử khôi phục
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tải lại toàn trang
          </button>
        </div>
      </div>
    </div>
  );
}
