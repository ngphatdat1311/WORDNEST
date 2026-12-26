import { ImageResponse } from 'next/og';
import { BILLING_SKUS, formatVndShortK } from '@/lib/billing-catalog';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

async function loadVietnameseFont(weight: 500 | 700): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@${weight}&display=swap`,
      {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; WordNestOG/1.0)' },
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\((https:[^)]+\.(?:ttf|woff))\)/i);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(2500) });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

export default async function OpenGraphImage() {
  const [regularFont, boldFont] = await Promise.all([
    loadVietnameseFont(500),
    loadVietnameseFont(700),
  ]);

  const fonts: Array<{ name: string; data: ArrayBuffer; weight: 500 | 700; style: 'normal' }> = [];
  if (regularFont) fonts.push({ name: 'Be Vietnam Pro', data: regularFont, weight: 500, style: 'normal' });
  if (boldFont) fonts.push({ name: 'Be Vietnam Pro', data: boldFont, weight: 700, style: 'normal' });

  const hasViFont = fonts.length > 0;
  const fontFamily = hasViFont ? 'Be Vietnam Pro, sans-serif' : 'sans-serif';
  const selfStudyPriceVi = PLAN_ENTITLEMENTS.self_study.priceText;
  const selfStudyPriceAscii = `${formatVndShortK(BILLING_SKUS.self_study_year.amountVnd)}/nam`;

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
          fontFamily,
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
                WordNest
              </span>
              <span style={{ fontSize: '18px', color: '#6E5B47' }}>
                {hasViFont
                  ? 'wordnest.vn · Tự học TOEIC thực chiến 450 – 990'
                  : 'wordnest.vn · Tu hoc TOEIC thuc chien 450 - 990'}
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
            WordNest v3.0 · Web &amp; Mobile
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
            {hasViFont
              ? 'Học từ vựng đi thẳng vào phòng thi TOEIC cùng Gia sư 1-1 Cô My'
              : 'Hoc tu vung di thang vao phong thi TOEIC cung Gia su 1-1 Co My'}
          </div>
          <div
            style={{
              fontSize: '23px',
              lineHeight: 1.45,
              color: '#5C4D3D',
              fontWeight: 500,
            }}
          >
            {hasViFont
              ? `Lộ trình từng ngày · 1.000 câu Đề Thực Chiến kiểm định 3 lớp · Lời giải tiếng Việt 0đ & Thanh toán VietQR từ ${selfStudyPriceVi}.`
              : `Lo trinh tung ngay · 1.000 cau De Thuc Chien kiem dinh 3 lop · Loi giai tieng Viet & VietQR tu ${selfStudyPriceAscii}.`}
          </div>
        </div>

        {/* 4 Concrete Proof Pills */}
        <div style={{ display: 'flex', gap: '18px' }}>
          {(hasViFont
            ? [
                { big: '2.000+', sub: 'Từ vựng FSRS v5' },
                { big: '1.000 câu', sub: '5 Bộ Đề Độc Quyền' },
                { big: '300+ câu', sub: 'Đi chợ Tự lắp đề' },
                { big: 'Cô My 1-1', sub: 'Giải thích & Giọng đọc' },
              ]
            : [
                { big: '2.000+', sub: 'Tu vung FSRS v5' },
                { big: '1.000 cau', sub: '5 Bo De Doc Quyen' },
                { big: '300+ cau', sub: 'Di cho Tu lap de' },
                { big: 'Co My 1-1', sub: 'Giai thich & Giong doc' },
              ]
          ).map((item) => (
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
              <span style={{ fontSize: '16px', color: '#5A4C3E', marginTop: '4px', fontWeight: 500 }}>
                {item.sub}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts.length ? { fonts } : {}),
    }
  );
}
