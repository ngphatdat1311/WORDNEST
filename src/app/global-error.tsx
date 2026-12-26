'use client';

import React, { useEffect } from 'react';
import { APP_NAME, SUPPORT_EMAIL } from '@/lib/app-config';
import { captureClientError } from '@/lib/observability.client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    try {
      captureClientError(error, {
        boundary: 'global-error',
        ...(error?.digest ? { digest: String(error.digest) } : {}),
      });
    } catch {
      // Never allow observability reporting to cause a secondary crash
    }
  }, [error]);

  const digest = typeof error?.digest === 'string' && error.digest.trim() ? error.digest.trim() : null;

  return (
    <html lang="vi">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Sự cố hệ thống · {APP_NAME}</title>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          backgroundColor: '#F5F0E6',
          color: '#231D18',
          fontFamily:
            'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
          boxSizing: 'border-box',
        }}
      >
        <main
          data-testid="global-error-page"
          style={{
            width: '100%',
            maxWidth: '480px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #DDD4C5',
            borderRadius: '24px',
            padding: '32px 28px',
            boxShadow: '0 10px 30px rgba(44, 36, 28, 0.08)',
            textAlign: 'center',
            boxSizing: 'border-box',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: '52px',
              height: '52px',
              margin: '0 auto 16px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #9C7F57 0%, #6E5538 100%)',
              color: '#FDFAF5',
              fontSize: '26px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            W
          </div>

          <div
            style={{
              display: 'inline-block',
              padding: '4px 12px',
              borderRadius: '999px',
              backgroundColor: '#F3EBDD',
              color: '#7A4F2B',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.04em',
              marginBottom: '12px',
            }}
          >
            {APP_NAME} · Phục hồi an toàn
          </div>

          <h1
            style={{
              margin: '0 0 12px',
              fontSize: '24px',
              lineHeight: 1.3,
              fontWeight: 700,
              color: '#231D18',
            }}
          >
            Đã xảy ra sự cố ngoài ý muốn
          </h1>

          <p
            style={{
              margin: '0 0 20px',
              fontSize: '14px',
              lineHeight: 1.6,
              color: '#574D42',
            }}
          >
            Bàn học {APP_NAME} vừa gặp trục trặc khi tải giao diện. Toàn bộ từ vựng FSRS,
            lịch sử thi và cài đặt của bạn vẫn được bảo toàn an toàn.
          </p>

          {digest && (
            <div
              style={{
                margin: '0 0 20px',
                padding: '10px 14px',
                borderRadius: '12px',
                backgroundColor: '#F5F0E6',
                border: '1px solid #DDD4C5',
                fontSize: '12px',
                color: '#574D42',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                wordBreak: 'break-all',
              }}
            >
              Mã tham chiếu: {digest}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: '44px',
                padding: '10px 20px',
                borderRadius: '12px',
                border: 'none',
                backgroundColor: '#735936',
                color: '#FFFFFF',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              Thử tải lại
            </button>

            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Intentional hard navigation in global-error when RootLayout has failed */}
            <a
              href="/"
              style={{
                minHeight: '44px',
                padding: '10px 20px',
                borderRadius: '12px',
                border: '1px solid #C7BBA7',
                backgroundColor: '#F5F0E6',
                color: '#231D18',
                fontSize: '14px',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxSizing: 'border-box',
              }}
            >
              Về trang chủ
            </a>
          </div>

          <p
            style={{
              margin: '20px 0 0',
              fontSize: '12px',
              lineHeight: 1.5,
              color: '#574D42',
            }}
          >
            Nếu lỗi vẫn tiếp diễn, vui lòng gửi mã tham chiếu tới{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              style={{ color: '#735936', fontWeight: 600, textDecoration: 'underline' }}
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </main>
      </body>
    </html>
  );
}
