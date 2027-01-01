import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { APP_NAME, SITE_DOMAIN } from '@/lib/app-config';
import {
  BILLING_SKUS,
  CLUB_PRICE_PER_MEMBER_VND,
  formatVndShortK,
} from '@/lib/billing-catalog';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

export const alt = `Bảng giá các gói học TOEIC ${APP_NAME} — 0đ · 149k/năm · 69k/tháng · CLB từ 39k`;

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

export default async function PricingOpenGraphImage() {
  const { regular, bold } = await loadLocalVietnameseFonts();

  const selfStudyPrice = `${formatVndShortK(BILLING_SKUS.self_study_year.amountVnd)}/năm`;
  const proPrice = `${formatVndShortK(BILLING_SKUS.pro_month.amountVnd)}/tháng`;
  const clubPrice = `từ ${formatVndShortK(CLUB_PRICE_PER_MEMBER_VND)}`;

  const pricingCards = [
    {
      name: PLAN_ENTITLEMENTS.free.shortLabel,
      price: '0đ',
      note: 'Đề mẫu + 100 từ FSRS',
      highlight: false,
    },
    {
      name: PLAN_ENTITLEMENTS.self_study.shortLabel,
      price: selfStudyPrice,
      note: 'Đủ 14 Bộ Đề · 2.800 câu',
      highlight: true,
    },
    {
      name: PLAN_ENTITLEMENTS.pro.shortLabel,
      price: proPrice,
      note: 'Cô My 1-1 + giọng Aoede',
      highlight: false,
    },
    {
      name: 'Lớp Học / CLB',
      price: clubPrice,
      note: 'Cổng Giáo Viên + chấm tự động',
      highlight: false,
    },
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
          padding: '54px 64px',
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
            background: 'linear-gradient(90deg, #174B46 0%, #6E5538 55%, #9C7F57 100%)',
          }}
        />

        {/* Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, #174B46 0%, #25372A 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FDFAF5',
                fontSize: '32px',
                fontWeight: 700,
              }}
            >
              W
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '30px', fontWeight: 700, letterSpacing: '-0.02em' }}>
                {`${APP_NAME} · Bảng Giá Minh Bạch`}
              </span>
              <span style={{ fontSize: '18px', color: '#6E5B47', fontWeight: 400 }}>
                {`${SITE_DOMAIN} · VietQR PayOS kích hoạt sau 5 giây`}
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: '#25372A',
              color: '#F4EFE6',
              fontSize: '17px',
              fontWeight: 700,
            }}
          >
            Không tự động trừ tiền
          </div>
        </div>

        {/* Main Headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '1060px' }}>
          <div
            style={{
              fontSize: '46px',
              fontWeight: 700,
              lineHeight: 1.18,
              letterSpacing: '-0.02em',
              color: '#231B13',
            }}
          >
            {`0đ · ${selfStudyPrice} · ${proPrice} · CLB ${clubPrice}`}
          </div>
          <div
            style={{
              fontSize: '22px',
              lineHeight: 1.42,
              color: '#5C4D3D',
              fontWeight: 400,
            }}
          >
            Mở trọn 14 Bộ Đề Thực Chiến TOEIC (2.800 câu kiểm định 3 lớp), 200/200 lời giải tiếng Việt, Sổ từ FSRS &amp; Gia sư 1-1 Cô My.
          </div>
        </div>

        {/* 4 Tier Pills */}
        <div style={{ display: 'flex', gap: '16px' }}>
          {pricingCards.map((tier) => (
            <div
              key={tier.name}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                padding: '18px 20px',
                borderRadius: '18px',
                backgroundColor: tier.highlight ? '#174B46' : '#FDFAF5',
                border: tier.highlight ? '2px solid #174B46' : '2px solid #E2D8C8',
                color: tier.highlight ? '#FDFAF5' : '#2B2219',
              }}
            >
              <span
                style={{
                  fontSize: '15px',
                  fontWeight: 700,
                  color: tier.highlight ? '#DFC38E' : '#6E5B47',
                }}
              >
                {tier.name}
              </span>
              <span
                style={{
                  fontSize: '28px',
                  fontWeight: 700,
                  marginTop: '6px',
                  color: tier.highlight ? '#FFFFFF' : '#174B46',
                }}
              >
                {tier.price}
              </span>
              <span
                style={{
                  fontSize: '14px',
                  marginTop: '6px',
                  color: tier.highlight ? '#E6EFEA' : '#5A4C3E',
                  fontWeight: 400,
                }}
              >
                {tier.note}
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
