'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Building2,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Moon,
  QrCode,
  Share2,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useDialogA11y } from '@/lib/use-focus-trap';

export interface ShareableCertificateData {
  headline: string;
  scoreBig: string;
  scoreUnit?: string;
  subtitle: string;
  badgeText: string;
  metrics: Array<{ label: string; value: string }>;
  footerNote?: string;
  defaultLearnerName?: string;
  clubName?: string;
  referralCode?: string;
}

interface ShareableResultCardModalProps {
  open: boolean;
  data: ShareableCertificateData | null;
  onClose: () => void;
  onToast?: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

type CardAspect = 'square' | 'story' | 'landscape';
type CardTheme = 'light' | 'dark';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

interface CertificateBrandOptions {
  clubName?: string;
  clubLogoImg?: HTMLImageElement | null;
  qrImg?: HTMLImageElement | null;
  referralLabel?: string;
}

function renderCertificateCanvas(
  canvas: HTMLCanvasElement,
  data: ShareableCertificateData,
  learnerName: string,
  aspect: CardAspect,
  cardTheme: CardTheme,
  brand?: CertificateBrandOptions
) {
  const isStory = aspect === 'story';
  const isLandscape = aspect === 'landscape';
  const isDark = cardTheme === 'dark';
  const W = isLandscape ? 1200 : 1080;
  const H = isStory ? 1920 : isLandscape ? 630 : 1080;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Warm Editorial Ivory OR Midnight Forest Dark Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (isDark) {
    bg.addColorStop(0, '#0F1B1A');
    bg.addColorStop(0.55, '#132624');
    bg.addColorStop(1, '#1A1714');
  } else {
    bg.addColorStop(0, '#FBF7EE');
    bg.addColorStop(0.55, '#F3EBD9');
    bg.addColorStop(1, '#E9DEC7');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.36, 40, W * 0.5, H * 0.36, W * 0.65);
  glow.addColorStop(0, isDark ? 'rgba(218, 179, 114, 0.16)' : 'rgba(166, 123, 67, 0.14)');
  glow.addColorStop(1, 'rgba(166, 123, 67, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 2. Luxury Double Border Frame
  const pad = isLandscape ? 28 : 54;
  ctx.strokeStyle = isDark ? 'rgba(218, 179, 114, 0.55)' : 'rgba(139, 111, 71, 0.65)';
  ctx.lineWidth = isLandscape ? 2.5 : 3;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, isLandscape ? 22 : 28);
  ctx.stroke();

  ctx.strokeStyle = isDark ? 'rgba(218, 179, 114, 0.22)' : 'rgba(23, 75, 70, 0.28)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, pad + 10, pad + 10, W - (pad + 10) * 2, H - (pad + 10) * 2, isLandscape ? 16 : 20);
  ctx.stroke();

  const cleanName = learnerName.trim() || 'Học viên WordNest';
  const todayStr = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Dedicated crisp 1200x630 LinkedIn / Facebook Landscape Layout (UX-305)
  const cardW = W - 210;
  const cardX = (W - cardW) / 2;
  const footerY = H - (isStory ? 135 : 98);

  if (isLandscape) {
    const hasClubHeader = Boolean((brand?.clubName || '').trim() || brand?.clubLogoImg);
    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('W O R D N E S T  ·  T O E I C  A C A D E M Y', 72, hasClubHeader ? 104 : 92);

    const pillText = data.badgeText.toUpperCase();
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    const pillW = Math.min(480, ctx.measureText(pillText).width + 40);
    ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
    drawRoundedRect(ctx, 72, hasClubHeader ? 122 : 114, pillW, 36, 18);
    ctx.fill();
    ctx.fillStyle = isDark ? '#112220' : '#FBF7EE';
    ctx.fillText(pillText, 92, hasClubHeader ? 146 : 138);

    ctx.fillStyle = isDark ? '#C8B89A' : '#7A5B36';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('CHỨNG NHẬN THÀNH TÍCH HỌC TẬP', 72, 206);

    ctx.fillStyle = isDark ? '#FBF7EE' : '#1C2422';
    ctx.font = '700 44px Georgia, "Times New Roman", serif';
    ctx.fillText(cleanName, 72, 260);

    ctx.fillStyle = isDark ? 'rgba(251,247,238,0.82)' : '#4B4136';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    const subLines = wrapText(ctx, data.subtitle, 520).slice(0, 2);
    subLines.forEach((line, i) => {
      ctx.fillText(line, 72, 304 + i * 28);
    });

    // 3 metrics strip on bottom left
    const metrics = data.metrics.slice(0, 3);
    const tileW = 166;
    const gap = 14;
    metrics.forEach((m, i) => {
      const tx = 72 + i * (tileW + gap);
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.86)';
      drawRoundedRect(ctx, tx, 386, tileW, 108, 16);
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(218,179,114,0.3)' : 'rgba(139,111,71,0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
      ctx.font = '700 28px Georgia, "Times New Roman", serif';
      ctx.fillText(m.value, tx + tileW / 2, 434);
      ctx.fillStyle = isDark ? '#D5DDD9' : '#5D5348';
      ctx.font = '600 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(m.label, tx + tileW / 2, 468);
    });

    // Right Score Showcase Card
    const lCardX = 650;
    const lCardY = 82;
    const lCardW = 478;
    const lCardH = 412;
    const cardGrad = ctx.createLinearGradient(lCardX, lCardY, lCardX + lCardW, lCardY + lCardH);
    cardGrad.addColorStop(0, '#174B46');
    cardGrad.addColorStop(1, '#0E2E2B');
    ctx.fillStyle = cardGrad;
    drawRoundedRect(ctx, lCardX, lCardY, lCardW, lCardH, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 179, 114, 0.55)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, lCardX + 12, lCardY + 12, lCardW - 24, lCardH - 24, 18);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#DFC38E';
    ctx.font = '600 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(data.headline, lCardX + lCardW / 2, lCardY + 94);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 110px Georgia, "Times New Roman", serif';
    ctx.fillText(data.scoreBig, lCardX + lCardW / 2, lCardY + 236);
    if (data.scoreUnit) {
      ctx.fillStyle = '#D5E7E4';
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(data.scoreUnit, lCardX + lCardW / 2, lCardY + 292);
    }
    ctx.fillStyle = 'rgba(251, 247, 238, 0.78)';
    ctx.font = 'italic 18px Georgia, "Times New Roman", serif';
    ctx.fillText('wordnest.io.vn · Luyện TOEIC cùng Cô My', lCardX + lCardW / 2, lCardY + 356);

    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#A5B2AE' : '#5D5348';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(data.footerNote || `Ghi nhận ngày ${todayStr}`, 72, 560);
    ctx.textAlign = 'right';
    ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('wordnest.io.vn', W - (brand?.qrImg ? 186 : 72), 560);
  } else {
    const topY = isStory ? 180 : 122;

    // 3. Top Brand Row
    ctx.textAlign = 'center';
    ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('W O R D N E S T  ·  T O E I C  A C A D E M Y', W / 2, topY);

    // Badge pill
    const pillText = data.badgeText.toUpperCase();
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    const pillW = Math.min(W - 220, ctx.measureText(pillText).width + 64);
    const pillY = topY + (isStory ? 56 : 36);
    ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
    drawRoundedRect(ctx, (W - pillW) / 2, pillY, pillW, 48, 24);
    ctx.fill();
    ctx.fillStyle = isDark ? '#112220' : '#FBF7EE';
    ctx.fillText(pillText, W / 2, pillY + 32);

    // 4. Learner Name & Headline
    const nameY = pillY + (isStory ? 165 : 108);
    ctx.fillStyle = isDark ? '#C8B89A' : '#7A5B36';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('CHỨNG NHẬN THÀNH TÍCH HỌC TẬP', W / 2, nameY);

    ctx.fillStyle = isDark ? '#FBF7EE' : '#1C2422';
    ctx.font = '700 54px Georgia, "Times New Roman", serif';
    ctx.fillText(cleanName, W / 2, nameY + 70);

    // Ornamental gold divider
    const divY = nameY + 104;
    ctx.strokeStyle = 'rgba(218, 179, 114, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 140, divY);
    ctx.lineTo(W / 2 + 140, divY);
    ctx.stroke();

    // 5. Big Score Showcase Card
    const cardH = isStory ? 440 : 280;
    const cardY = divY + (isStory ? 80 : 38);

    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    cardGrad.addColorStop(0, '#174B46');
    cardGrad.addColorStop(1, '#113834');
    ctx.fillStyle = cardGrad;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fill();

    ctx.strokeStyle = 'rgba(218, 179, 114, 0.55)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, cardX + 12, cardY + 12, cardW - 24, cardH - 24, 20);
    ctx.stroke();

    ctx.fillStyle = '#DFC38E';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(data.headline, W / 2, cardY + (isStory ? 90 : 62));

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${isStory ? 132 : 104}px Georgia, "Times New Roman", serif`;
    ctx.fillText(data.scoreBig, W / 2, cardY + (isStory ? 245 : 178));

    if (data.scoreUnit) {
      ctx.fillStyle = '#D5E7E4';
      ctx.font = '600 26px system-ui, -apple-system, sans-serif';
      ctx.fillText(data.scoreUnit, W / 2, cardY + (isStory ? 305 : 220));
    }

    // Subtitle wrapped inside card
    ctx.fillStyle = 'rgba(251, 247, 238, 0.88)';
    ctx.font = '500 23px system-ui, -apple-system, sans-serif';
    const subLines = wrapText(ctx, data.subtitle, cardW - 96).slice(0, 2);
    subLines.forEach((line, i) => {
      ctx.fillText(line, W / 2, cardY + (isStory ? 365 : 254) + i * 32);
    });

    // 6. Metrics Strip (3 tiles)
    const metrics = data.metrics.slice(0, 3);
    const gap = 24;
    const tileW = (cardW - gap * (metrics.length - 1)) / Math.max(1, metrics.length);
    const tileH = isStory ? 164 : 124;
    const tileY = cardY + cardH + (isStory ? 72 : 34);

    metrics.forEach((m, i) => {
      const tx = cardX + i * (tileW + gap);
      ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.84)';
      drawRoundedRect(ctx, tx, tileY, tileW, tileH, 20);
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(218, 179, 114, 0.3)' : 'rgba(139, 111, 71, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
      ctx.font = `700 ${isStory ? 44 : 34}px Georgia, "Times New Roman", serif`;
      ctx.fillText(m.value, tx + tileW / 2, tileY + (isStory ? 84 : 62));

      ctx.fillStyle = isDark ? '#D5DDD9' : '#5D5348';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(m.label, tx + tileW / 2, tileY + (isStory ? 128 : 96));
    });

    // 7. Motivational quote on Story layout
    if (isStory) {
      const quoteY = tileY + tileH + 115;
      ctx.fillStyle = isDark ? '#D5DDD9' : '#4B4136';
      ctx.font = 'italic 30px Georgia, "Times New Roman", serif';
      ctx.fillText('“Mỗi ngày tiến bộ một bước, mục tiêu TOEIC sẽ trong tầm tay.”', W / 2, quoteY);
    }

    // 8. Footer with Date & Domain
    ctx.strokeStyle = isDark ? 'rgba(218, 179, 114, 0.3)' : 'rgba(139, 111, 71, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cardX, footerY - 46);
    ctx.lineTo(cardX + cardW, footerY - 46);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#A5B2AE' : '#5D5348';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(data.footerNote || `Ghi nhận ngày ${todayStr}`, cardX, footerY);

    ctx.textAlign = 'right';
    ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('wordnest.io.vn · Luyện TOEIC cùng Cô My', cardX + cardW, footerY);
  }

  // 9. Club Co-Branding (Name & Logo) + Referral QR Code (UX-603 — rendered across Square, Story AND Landscape!)
  const clubLabel = (brand?.clubName || '').trim();
  if (clubLabel || brand?.clubLogoImg) {
    const logoSize = isLandscape ? 36 : 44;
    const bx = isLandscape ? 72 : cardX;
    const by = isLandscape ? 44 : pad + 26;
    if (brand?.clubLogoImg) {
      ctx.save();
      drawRoundedRect(ctx, bx, by, logoSize, logoSize, 9);
      ctx.clip();
      ctx.drawImage(brand.clubLogoImg, bx, by, logoSize, logoSize);
      ctx.restore();
    }
    if (clubLabel) {
      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? '#DFC38E' : '#174B46';
      ctx.font = isLandscape
        ? '700 15px system-ui, -apple-system, sans-serif'
        : '700 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `ĐỒNG HÀNH CÙNG: ${clubLabel.toUpperCase()}`,
        brand?.clubLogoImg ? bx + logoSize + 10 : bx,
        by + (isLandscape ? 23 : 28)
      );
    }
  }

  if (brand?.qrImg) {
    const qrSize = isLandscape ? 76 : 104;
    const qx = W - pad - qrSize - 22;
    const qy = isLandscape ? H - pad - qrSize - 24 : footerY - qrSize - 62;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, qx - 8, qy - 8, qrSize + 16, qrSize + 30, 14);
    ctx.fill();
    ctx.drawImage(brand.qrImg, qx, qy, qrSize, qrSize);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#174B46';
    ctx.font = isLandscape
      ? '700 10.5px system-ui, -apple-system, sans-serif'
      : '700 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      brand.referralLabel || 'Quét học thử TOEIC miễn phí',
      qx + qrSize / 2,
      qy + qrSize + 15,
      qrSize + 10
    );
  }
}

export function ShareableResultCardModal({
  open,
  data,
  onClose,
  onToast,
}: ShareableResultCardModalProps) {
  const [aspect, setAspect] = useState<CardAspect>('square');
  const [cardTheme, setCardTheme] = useState<CardTheme>('light');
  const [customName, setCustomName] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem('wn_share_card_name') || '';
    } catch {
      return '';
    }
  });
  const [clubName, setClubName] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem('wn_share_club_name') || '';
    } catch {
      return '';
    }
  });
  const [clubLogoDataUrl, setClubLogoDataUrl] = useState<string | null>(null);
  const [showRefQr, setShowRefQr] = useState<boolean>(true);
  const [copiedRefLink, setCopiedRefLink] = useState<boolean>(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [sharingNative, setSharingNative] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(open, dialogRef);

  const effectiveName = customName || data?.defaultLearnerName || 'Học viên WordNest';
  const effectiveClubName = clubName || data?.clubName || '';
  const refSlug =
    data?.referralCode ||
    effectiveName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 14) ||
    'wordnest';
  const referralUrl = `https://wordnest.io.vn/?ref=${encodeURIComponent(refSlug)}`;

  useEffect(() => {
    if (!open || !data || !canvasRef.current) return;
    let cancelled = false;
    const canvasEl = canvasRef.current;

    const loadImg = (src: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    (async () => {
      const [logoImg, qrImg] = await Promise.all([
        clubLogoDataUrl ? loadImg(clubLogoDataUrl) : Promise.resolve(null),
        showRefQr
          ? QRCode.toDataURL(referralUrl, { width: 160, margin: 1 })
              .then((url) => loadImg(url))
              .catch(() => null)
          : Promise.resolve(null),
      ]);
      if (cancelled || !canvasEl) return;
      renderCertificateCanvas(canvasEl, data, effectiveName, aspect, cardTheme, {
        clubName: effectiveClubName,
        clubLogoImg: logoImg,
        qrImg,
        referralLabel: 'Quét học thử TOEIC miễn phí',
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [open, data, effectiveName, effectiveClubName, clubLogoDataUrl, showRefQr, referralUrl, aspect, cardTheme]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !data || typeof document === 'undefined') return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-thanh-tich-${aspect}-${Date.now().toString(36)}.png`;
    a.click();
    onToast?.('Đã tải ảnh Thẻ Thành Tích sắc nét về máy!', 'success');
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        onToast?.('Trình duyệt chưa hỗ trợ sao chép ảnh trực tiếp — bạn bấm Tải ảnh PNG nhé!', 'default');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImage(true);
      onToast?.('Đã sao chép ảnh vào bộ nhớ tạm — Ctrl+V dán thẳng lên Facebook/Zalo/LinkedIn!', 'success');
      window.setTimeout(() => setCopiedImage(false), 2000);
    } catch {
      onToast?.('Không sao chép được ảnh trực tiếp — bạn dùng nút Tải ảnh PNG nhé!', 'default');
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const buildShareCaption = () =>
    `Hôm nay mình đạt ${data.scoreBig}${data.scoreUnit ? ` (${data.scoreUnit})` : ''} trên WordNest! ${data.subtitle} — Luyện TOEIC mỗi ngày cùng Cô My tại wordnest.io.vn`;

  const handleCopyCaption = async () => {
    const caption = buildShareCaption();
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      onToast?.('Đã sao chép lời khoe thành tích!', 'success');
      window.setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      onToast?.('Không sao chép được tự động, bạn có thể tải ảnh trực tiếp nhé.', 'default');
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare || sharingNative) return;
    setSharingNative(true);
    const caption = buildShareCaption();
    try {
      const canvas = canvasRef.current;
      let sharedWithFile = false;
      if (canvas) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob && typeof File !== 'undefined') {
          const file = new File(
            [blob],
            `wordnest-thanh-tich-${aspect}.png`,
            { type: 'image/png' }
          );
          if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Thành tích học tập WordNest',
              text: caption,
              files: [file],
            });
            sharedWithFile = true;
          }
        }
      }
      if (!sharedWithFile) {
        await navigator.share({
          title: 'Thành tích học tập WordNest',
          text: caption,
          url: referralUrl,
        });
      }
      onToast?.('Đã mở chia sẻ thành tích thành công!', 'success');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      onToast?.('Thiết bị chưa chia sẻ trực tiếp được — bạn dùng nút Tải ảnh PNG nhé!', 'default');
    } finally {
      setSharingNative(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 m-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Thẻ Chứng Nhận Thành Tích WordNest"
        data-testid="shareable-result-card-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl p-4 sm:p-6 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Thẻ Chứng Nhận Thành Tích
            </h2>
            <p className="text-xs" style={{ color: 'var(--text3)' }}>
              Tải ảnh chuẩn HD không vỡ chữ để lưu kỷ niệm hoặc chia sẻ lên Facebook, Zalo, TikTok.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer hover:opacity-80 shrink-0"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls: Name + Format Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--text2)' }}>
              Tên hiển thị trên thẻ
            </span>
            <input
              type="text"
              data-testid="share-card-name-input"
              value={customName}
              onChange={(e) => {
                const next = e.target.value;
                setCustomName(next);
                try {
                  window.localStorage.setItem('wn_share_card_name', next);
                } catch {
                  // ignore
                }
              }}
              placeholder={data.defaultLearnerName || 'Nhập tên của bạn...'}
              maxLength={32}
              className="w-full h-9 px-3 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </label>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold block" style={{ color: 'var(--text2)' }}>
                Chọn khung ảnh &amp; tông màu
              </span>
              <button
                type="button"
                data-testid="share-card-theme-toggle"
                onClick={() => setCardTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                className="px-2 py-0.5 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                {cardTheme === 'light' ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                <span>{cardTheme === 'light' ? 'Nền Tối' : 'Nền Sáng'}</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="share-aspect-square"
                onClick={() => setAspect('square')}
                className="h-9 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: aspect === 'square' ? 'var(--accent-soft)' : 'var(--bg)',
                  borderColor: aspect === 'square' ? 'var(--accent)' : 'var(--border)',
                  color: aspect === 'square' ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                Vuông 1:1
              </button>
              <button
                type="button"
                data-testid="share-aspect-landscape"
                onClick={() => setAspect('landscape')}
                className="h-9 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: aspect === 'landscape' ? 'var(--accent-soft)' : 'var(--bg)',
                  borderColor: aspect === 'landscape' ? 'var(--accent)' : 'var(--border)',
                  color: aspect === 'landscape' ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                Ngang 1200×630
              </button>
              <button
                type="button"
                data-testid="share-aspect-story"
                onClick={() => setAspect('story')}
                className="h-9 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: aspect === 'story' ? 'var(--accent-soft)' : 'var(--bg)',
                  borderColor: aspect === 'story' ? 'var(--accent)' : 'var(--border)',
                  color: aspect === 'story' ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                Story 9:16
              </button>
            </div>
          </div>
        </div>

        {/* Club Co-Branding & Referral QR Controls (UX-603) */}
        <div
          className="rounded-2xl border p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <input
              type="text"
              data-testid="cert-club-name-input"
              value={clubName}
              onChange={(e) => {
                const next = e.target.value;
                setClubName(next);
                try {
                  window.localStorage.setItem('wn_share_club_name', next);
                } catch {
                  // ignore
                }
              }}
              placeholder="Tên CLB / Lớp (VD: BEC Bách Khoa)"
              maxLength={36}
              className="flex-1 h-8 px-2.5 rounded-lg border text-xs outline-none"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <label
              className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 hover:opacity-85"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Tải ảnh logo CLB (PNG/JPG)"
            >
              <Upload className="w-3 h-3" />
              <span>Logo</span>
              <input
                type="file"
                data-testid="cert-club-logo-input"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setClubLogoDataUrl(reader.result);
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
              <input
                type="checkbox"
                data-testid="cert-toggle-ref-qr"
                checked={showRefQr}
                onChange={(e) => setShowRefQr(e.target.checked)}
              />
              <QrCode className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
              <span>QR mời bạn học thử miễn phí</span>
            </label>
            <button
              type="button"
              data-testid="cert-copy-ref-link"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(referralUrl);
                  setCopiedRefLink(true);
                  onToast?.('Đã sao chép link mời bạn bè (?ref=...) — chia sẻ để bạn bè vào học thử TOEIC miễn phí!', 'success');
                  window.setTimeout(() => setCopiedRefLink(false), 1800);
                } catch {
                  onToast?.(`Link mời của bạn: ${referralUrl}`, 'default');
                }
              }}
              className="px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--accent-text)' }}
            >
              {copiedRefLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedRefLink ? 'Đã chép link' : 'Chép link ?ref'}</span>
            </button>
          </div>
        </div>

        {/* Live Rendered Certificate Preview */}
        <div
          className="rounded-2xl border p-3 sm:p-4 flex justify-center items-center"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <canvas
            ref={canvasRef}
            data-testid="share-card-canvas"
            className={`rounded-xl shadow-md border ${
              aspect === 'story'
                ? 'max-h-[420px] w-auto'
                : aspect === 'landscape'
                  ? 'max-w-[540px] w-full h-auto'
                  : 'max-w-[380px] w-full h-auto'
            }`}
            style={{ borderColor: 'var(--border)' }}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            data-testid="btn-copy-share-caption"
            onClick={() => void handleCopyCaption()}
            className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {copiedCaption ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCaption ? 'Đã sao chép lời khoe' : 'Sao chép lời khoe'}
          </button>
          <button
            type="button"
            data-testid="btn-copy-share-image"
            onClick={() => void handleCopyImage()}
            className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--accent-text)' }}
          >
            {copiedImage ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ImageIcon className="w-3.5 h-3.5" />}
            {copiedImage ? 'Đã sao chép ảnh' : 'Sao chép ảnh'}
          </button>
          {canNativeShare && (
            <button
              type="button"
              data-testid="btn-native-share"
              disabled={sharingNative}
              onClick={() => void handleNativeShare()}
              className="px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              <Share2 className="w-3.5 h-3.5" />
              {sharingNative ? 'Đang mở chia sẻ...' : 'Chia sẻ ngay'}
            </button>
          )}
          <button
            type="button"
            data-testid="btn-download-share-png"
            onClick={handleDownloadPng}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Tải ảnh PNG ({aspect === 'story' ? '9:16' : aspect === 'landscape' ? '1200×630' : '1:1'})
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export { Share2 };
