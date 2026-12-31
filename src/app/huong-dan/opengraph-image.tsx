import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { APP_NAME, SITE_DOMAIN } from '@/lib/app-config';

export const runtime = 'nodejs';

export const alt = `Hướng Dẫn Học TOEIC & Cổng Giáo Viên ${APP_NAME} — Tự xử lý lỗi trong 30 giây`;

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

export default async function GuideOpenGraphImage() {
  const { regular, bold } = await loadLocalVietnameseFonts();

  const guideCards = [
    { big: '3 phút', sub: 'Bắt đầu Hành trình 6 Chặng' },
    { big: '14 Bộ Đề', sub: 'Học kèm Cô My & Thi thử' },
    { big: 'Giáo Viên', sub: 'Giao bài · Bảng điểm CLB' },
    { big: '30 giây', sub: 'Tự xử lý lỗi âm thanh & khóa' },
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
            background: 'linear-gradient(90deg, #6E5538 0%, #8B6F47 45%, #174B46 100%)',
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
                background: 'linear-gradient(135deg, #9C7F57 0%, #6E5538 100%)',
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
                {`${APP_NAME} · Trung Tâm Hướng Dẫn`}
              </span>
              <span style={{ fontSize: '18px', color: '#6E5B47', fontWeight: 400 }}>
                {`${SITE_DOMAIN}/huong-dan`}
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: '#174B46',
              color: '#F4EFE6',
              fontSize: '17px',
              fontWeight: 700,
            }}
          >
            Học viên · Giáo viên · CLB
          </div>
        </div>

        {/* Main Headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1060px' }}>
          <div
            style={{
              fontSize: '48px',
              fontWeight: 700,
              lineHeight: 1.18,
              letterSpacing: '-0.02em',
              color: '#231B13',
            }}
          >
            Hướng Dẫn Học TOEIC &amp; Cổng Giáo Viên WordNest
          </div>
          <div
            style={{
              fontSize: '23px',
              lineHeight: 1.45,
              color: '#5C4D3D',
              fontWeight: 400,
            }}
          >
            {`Tự xử lý lỗi trong 30 giây · Làm quen phòng thi, hỏi Gia sư 1-1 Cô My và quản lý lớp học tại ${SITE_DOMAIN}.`}
          </div>
        </div>

        {/* 4 Guide Highlights */}
        <div style={{ display: 'flex', gap: '18px' }}>
          {guideCards.map((item) => (
            <div
              key={item.big}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                padding: '18px 20px',
                borderRadius: '18px',
                backgroundColor: '#FDFAF5',
                border: '2px solid #E2D8C8',
              }}
            >
              <span style={{ fontSize: '27px', fontWeight: 700, color: '#7D613D' }}>{item.big}</span>
              <span style={{ fontSize: '15px', color: '#5A4C3E', marginTop: '6px', fontWeight: 400 }}>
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
