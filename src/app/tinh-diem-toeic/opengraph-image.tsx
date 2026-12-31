import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { APP_NAME, SITE_DOMAIN } from '@/lib/app-config';

export const runtime = 'nodejs';

export const alt = `Tính điểm TOEIC chuẩn 10–990 & Quy đổi trình độ CEFR — ${APP_NAME}`;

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

export default async function ToeicScoreOpenGraphImage() {
  const { regular, bold } = await loadLocalVietnameseFonts();

  const bandCards = [
    {
      band: '450–550',
      cefr: 'A2 – B1',
      note: 'Xây nền Part 1–2–5',
      highlight: false,
    },
    {
      band: '600–700',
      cefr: 'B1',
      note: 'Đầu ra đại học chuẩn',
      highlight: true,
    },
    {
      band: '750–850',
      cefr: 'B2',
      note: 'Tăng tốc Part 3–4–7',
      highlight: false,
    },
    {
      band: '850–990',
      cefr: 'B2 – C1',
      note: 'Chinh phục bẫy nâng cao',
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
                {`${APP_NAME} · Bảng Quy Đổi Điểm TOEIC`}
              </span>
              <span style={{ fontSize: '18px', color: '#6E5B47', fontWeight: 400 }}>
                {`${SITE_DOMAIN}/tinh-diem-toeic · Công cụ tính điểm miễn phí`}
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
            Thang điểm 10 – 990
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
            Tính điểm TOEIC &amp; Xếp trình độ CEFR tức thì
          </div>
          <div
            style={{
              fontSize: '22px',
              lineHeight: 1.42,
              color: '#5C4D3D',
              fontWeight: 400,
            }}
          >
            Nhập số câu đúng Listening &amp; Reading (0–100) để quy đổi điểm chuẩn, phân tích cân bằng Nghe–Đọc và chọn đúng mốc Đề Thực Chiến WordNest.
          </div>
        </div>

        {/* 4 Band Pills */}
        <div style={{ display: 'flex', gap: '16px' }}>
          {bandCards.map((item) => (
            <div
              key={item.band}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                padding: '18px 20px',
                borderRadius: '18px',
                backgroundColor: item.highlight ? '#174B46' : '#FDFAF5',
                border: item.highlight ? '2px solid #174B46' : '2px solid #E2D8C8',
                color: item.highlight ? '#FDFAF5' : '#2B2219',
              }}
            >
              <span
                style={{
                  fontSize: '15px',
                  fontWeight: 700,
                  color: item.highlight ? '#DFC38E' : '#6E5B47',
                }}
              >
                {`CEFR ${item.cefr}`}
              </span>
              <span
                style={{
                  fontSize: '28px',
                  fontWeight: 700,
                  marginTop: '6px',
                  color: item.highlight ? '#FFFFFF' : '#174B46',
                }}
              >
                {item.band}
              </span>
              <span
                style={{
                  fontSize: '14px',
                  marginTop: '6px',
                  color: item.highlight ? '#E6EFEA' : '#5A4C3E',
                  fontWeight: 400,
                }}
              >
                {item.note}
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
