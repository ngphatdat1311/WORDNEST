'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw, RotateCcw } from 'lucide-react';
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
    <div
      className="min-h-dvh flex items-center justify-center p-6"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <main
        className="max-w-md w-full rounded-3xl border p-8 text-center space-y-4 shadow-sm"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red-text)' }}
        >
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-serif-display text-2xl font-bold tracking-tight">
          WordNest vừa gặp sự cố
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
          Đã có lỗi bất ngờ xảy ra trong phiên hiển thị. Toàn bộ từ vựng và tiến độ học của bạn vẫn được lưu an toàn.
        </p>
        {error?.digest && (
          <p
            className="text-xs font-mono px-3 py-2 rounded-xl border"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text3)',
            }}
          >
            Mã sự cố: {error.digest}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={reset}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Thử khôi phục</span>
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--text)',
            }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Tải lại toàn trang</span>
          </button>
          <Link
            href="/"
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-1.5 transition-colors"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
