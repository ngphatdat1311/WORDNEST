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
        <style>{`
          :root {
            color-scheme: light dark;
            --ge-bg: #F5F0E6;
            --ge-card: #FFFFFF;
            --ge-border: #DED5C6;
            --ge-border2: #C7BBA7;
            --ge-text: #1F1A15;
            --ge-muted: #52483E;
            --ge-accent: #1E5440;
            --ge-accent-soft: #E9F3EE;
            --ge-accent-text: #174433;
            --ge-shadow: 0 10px 30px rgba(20, 26, 23, 0.08);
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --ge-bg: #141311;
              --ge-card: #1F1C18;
              --ge-border: #35302A;
              --ge-border2: #494239;
              --ge-text: #F2ECE2;
              --ge-muted: #BCB0A0;
              --ge-accent: #27785B;
              --ge-accent-soft: #152B23;
              --ge-accent-text: #6BE0B2;
              --ge-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
            }
          }
        `}</style>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          backgroundColor: 'var(--ge-bg)',
          color: 'var(--ge-text)',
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
            backgroundColor: 'var(--ge-card)',
            border: '1px solid var(--ge-border)',
            borderRadius: '24px',
            padding: '32px 28px',
            boxShadow: 'var(--ge-shadow)',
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
              backgroundColor: 'var(--ge-accent)',
              color: '#F5F1E8',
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
              backgroundColor: 'var(--ge-accent-soft)',
              color: 'var(--ge-accent-text)',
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
              color: 'var(--ge-text)',
            }}
          >
            Đã xảy ra sự cố ngoài ý muốn
          </h1>

          <p
            style={{
              margin: '0 0 20px',
              fontSize: '14px',
              lineHeight: 1.6,
              color: 'var(--ge-muted)',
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
                backgroundColor: 'var(--ge-bg)',
                border: '1px solid var(--ge-border)',
                fontSize: '12px',
                color: 'var(--ge-muted)',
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
                backgroundColor: 'var(--ge-accent)',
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
                border: '1px solid var(--ge-border2)',
                backgroundColor: 'var(--ge-bg)',
                color: 'var(--ge-text)',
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
              color: 'var(--ge-muted)',
            }}
          >
            Nếu lỗi vẫn tiếp diễn, vui lòng gửi mã tham chiếu tới{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              style={{ color: 'var(--ge-accent-text)', fontWeight: 600, textDecoration: 'underline' }}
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
