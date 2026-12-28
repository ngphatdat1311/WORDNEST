import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { APP_NAME, SITE_DOMAIN } from '@/lib/app-config';
import { BILLING_SKUS, formatVndShortK } from '@/lib/billing-catalog';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

export const alt = `${APP_NAME} — Luyện Đề TOEIC Thực Chiến, 2.000+ Từ Vựng FSRS & Gia Sư 1-1 Cô My`;

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

interface LocalOgFonts {
  regular: ArrayBuffer;
  bold: ArrayBuffer;
}

let cachedFontsPromise: Promise<LocalOgFonts> | null = null;

function toExactArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

async function readLocalFontFile(
  fileName: 'NotoSans-Regular.ttf' | 'NotoSans-Bold.ttf'
): Promise<ArrayBuffer> {
  const buf = await readFile(path.join(process.cwd(), 'src', 'assets', 'fonts', fileName));
  return toExactArrayBuffer(buf);
}

function loadLocalVietnameseFonts(): Promise<LocalOgFonts> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = Promise.all([
      readLocalFontFile('NotoSans-Regular.ttf'),
      readLocalFontFile('NotoSans-Bold.ttf'),
    ])
      .then(([regular, bold]) => ({ regular, bold }))
      .catch((err) => {
        cachedFontsPromise = null;
        throw err;
      });
  }
  return cachedFontsPromise;
}

export default async function OpenGraphImage() {
  const { regular, bold } = await loadLocalVietnameseFonts();

  const selfStudyTier = PLAN_ENTITLEMENTS.self_study;
  const selfStudyPriceLabel = `${formatVndShortK(BILLING_SKUS.self_study_year.amountVnd)}/năm`;
  const proPriceLabel = `${formatVndShortK(BILLING_SKUS.pro_month.amountVnd)}/tháng`;

  const proofItems = [
    { big: '2.000+', sub: 'Từ vựng FSRS v5' },
    { big: '2.400 câu', sub: '12 Bộ Đề Độc Quyền' },
    { big: '373 câu', sub: 'Đi chợ Tự lắp đề' },
    { big: 'Cô My 1-1', sub: `${PLAN_ENTITLEMENTS.pro.shortLabel} từ ${proPriceLabel}` },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          backgroundColor: '#F5F0E6',
          color: '#2B2219',
          fontFamily: 'Noto Sans, sans-serif',
          position: 'relative',
        }}
      >
        {/* Top Accent Strip */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '12px',
            background: 'linear-gradient(90deg, #6E5538 0%, #8B6F47 50%, #2D4A36 100%)',
          }}
        />

        {/* Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '62px',
                height: '62px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, #9C7F57 0%, #6E5538 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FDFAF5',
                fontSize: '34px',
                fontWeight: 700,
              }}
            >
              W
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '32px', fontWeight: 700, letterSpacing: '-0.02em' }}>
                {APP_NAME}
              </span>
              <span style={{ fontSize: '18px', color: '#6E5B47', fontWeight: 400 }}>
                {`${SITE_DOMAIN} · Tự học TOEIC thực chiến 450 – 990`}
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: '#25372A',
              color: '#F4EFE6',
              fontSize: '18px',
              fontWeight: 700,
            }}
          >
            {`${APP_NAME} v3.2 · Web & Mobile`}
          </div>
        </div>

        {/* Main Headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '1040px' }}>
          <div
            style={{
              fontSize: '50px',
              fontWeight: 700,
              lineHeight: 1.18,
              letterSpacing: '-0.02em',
              color: '#231B13',
            }}
          >
            Học từ vựng đi thẳng vào phòng thi TOEIC cùng Gia sư 1-1 Cô My
          </div>
          <div
            style={{
              fontSize: '23px',
              lineHeight: 1.45,
              color: '#5C4D3D',
              fontWeight: 400,
            }}
          >
            {`Lộ trình từng ngày · 2.400 câu Đề Thực Chiến kiểm định 3 lớp · Lời giải tiếng Việt 0đ & VietQR gói ${selfStudyTier.shortLabel} từ ${selfStudyPriceLabel}.`}
          </div>
        </div>

        {/* 4 Concrete Proof Pills */}
        <div style={{ display: 'flex', gap: '18px' }}>
          {proofItems.map((item) => (
            <div
              key={item.big}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                padding: '18px 22px',
                borderRadius: '18px',
                backgroundColor: '#FDFAF5',
                border: '2px solid #E2D8C8',
              }}
            >
              <span style={{ fontSize: '28px', fontWeight: 700, color: '#7D613D' }}>{item.big}</span>
              <span style={{ fontSize: '16px', color: '#5A4C3E', marginTop: '4px', fontWeight: 400 }}>
                {item.sub}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Noto Sans', data: regular, weight: 400, style: 'normal' },
        { name: 'Noto Sans', data: bold, weight: 700, style: 'normal' },
      ],
    }
  );
}
