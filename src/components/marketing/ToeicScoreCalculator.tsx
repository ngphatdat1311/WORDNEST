'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Headphones,
  Mail,
  RotateCcw,
  Scale,
  Target,
} from 'lucide-react';
import { convertToeicRawToScaled } from '@/lib/toeic-score-scale';

const QUICK_PRESETS = [
  { label: 'Mới bắt đầu (~480)', listening: 50, reading: 50 },
  { label: 'Đầu ra ĐH (~650)', listening: 68, reading: 63 },
  { label: 'Khá giỏi (~785)', listening: 80, reading: 75 },
  { label: 'Mục tiêu 900+', listening: 92, reading: 89 },
] as const;

function parseRawInput(raw: string): number {
  if (!raw.trim()) return 0;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(100, parsed));
}

export function ToeicScoreCalculator() {
  const [listeningRaw, setListeningRaw] = useState<number>(65);
  const [readingRaw, setReadingRaw] = useState<number>(60);
  const [roadmapEmail, setRoadmapEmail] = useState('');
  const [roadmapStatus, setRoadmapStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [roadmapFeedback, setRoadmapFeedback] = useState('');

  const result = useMemo(
    () => convertToeicRawToScaled(listeningRaw, readingRaw),
    [listeningRaw, readingRaw]
  );

  const totalPct = Math.min(100, Math.round((result.totalScaled / 990) * 100));
  const listeningPct = Math.min(100, Math.round((result.listeningScaled / 495) * 100));
  const readingPct = Math.min(100, Math.round((result.readingScaled / 495) * 100));

  const weakSkill =
    result.balanceStatus === 'reading_stronger'
      ? 'listening'
      : result.balanceStatus === 'listening_stronger'
        ? 'grammar_reading'
        : 'all_round';

  const tryFreeHref = `/?app=1&track=${encodeURIComponent(result.recommendation.band)}&focus=${encodeURIComponent(weakSkill)}`;

  const handleSendRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roadmapEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setRoadmapStatus('error');
      setRoadmapFeedback('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    setRoadmapStatus('submitting');
    setRoadmapFeedback('');
    try {
      const targetTrack = `toeic_${result.recommendation.band.split('-')[0]}`;
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleaned,
          targetTrack,
          source: 'tinh_diem_toeic',
          note: `band=${result.recommendation.band};score=${result.totalScaled};focus=${weakSkill}`,
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setRoadmapStatus('error');
        setRoadmapFeedback(data?.error || 'Chưa thể gửi lúc này. Vui lòng thử lại sau giây lát.');
        return;
      }
      setRoadmapStatus('sent');
      setRoadmapFeedback(
        `Đã gửi Lộ trình TOEIC 30 ngày (${result.recommendation.band}) tới ${cleaned}!`
      );
      setRoadmapEmail('');
    } catch {
      setRoadmapStatus('error');
      setRoadmapFeedback('Mất kết nối mạng. Vui lòng thử lại sau vài giây.');
    }
  };

  return (
    <div
      data-testid="toeic-score-calculator"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* Left: Interactive Sliders & Direct Inputs */}
      <div className="lg:col-span-7 bg-warm-card rounded-2xl p-5 sm:p-6 space-y-5 border" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--text)' }}>
              Nhập số câu làm đúng của bạn
            </h2>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text3)' }}>
              Kéo thanh trượt hoặc nhập trực tiếp từ 0 đến 100 câu mỗi phần.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setListeningRaw(50);
              setReadingRaw(50);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors cursor-pointer hover:opacity-85"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--text2)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt về 50/50</span>
          </button>
        </div>

        {/* Listening Input Block */}
        <div
          className="rounded-xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label
              htmlFor="toeic-listening-input"
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: 'var(--text)' }}
            >
              <span
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue-text)' }}
              >
                <Headphones className="w-4 h-4" />
              </span>
              <span>Phần Nghe (Listening · Part 1–4)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="toeic-listening-input"
                data-testid="listening-number-input"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={listeningRaw}
                onChange={(e) => setListeningRaw(parseRawInput(e.target.value))}
                aria-label="Số câu đúng phần Nghe Listening"
                className="w-20 px-2.5 py-1.5 rounded-xl border text-center text-sm font-bold tabular-nums focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              />
              <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                / 100 câu
              </span>
            </div>
          </div>

          <input
            type="range"
            data-testid="listening-range-slider"
            min={0}
            max={100}
            step={1}
            value={listeningRaw}
            onChange={(e) => setListeningRaw(parseRawInput(e.target.value))}
            aria-label="Thanh trượt số câu đúng phần Nghe"
            className="w-full h-2 rounded-lg cursor-pointer accent-[var(--accent)]"
          />

          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span>0 câu</span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--blue-text)' }}>
              Quy đổi: {result.listeningScaled} / 495 điểm
            </span>
            <span>100 câu</span>
          </div>
        </div>

        {/* Reading Input Block */}
        <div
          className="rounded-xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label
              htmlFor="toeic-reading-input"
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: 'var(--text)' }}
            >
              <span
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <BookOpen className="w-4 h-4" />
              </span>
              <span>Phần Đọc (Reading · Part 5–7)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="toeic-reading-input"
                data-testid="reading-number-input"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={readingRaw}
                onChange={(e) => setReadingRaw(parseRawInput(e.target.value))}
                aria-label="Số câu đúng phần Đọc Reading"
                className="w-20 px-2.5 py-1.5 rounded-xl border text-center text-sm font-bold tabular-nums focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              />
              <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                / 100 câu
              </span>
            </div>
          </div>

          <input
            type="range"
            data-testid="reading-range-slider"
            min={0}
            max={100}
            step={1}
            value={readingRaw}
            onChange={(e) => setReadingRaw(parseRawInput(e.target.value))}
            aria-label="Thanh trượt số câu đúng phần Đọc"
            className="w-full h-2 rounded-lg cursor-pointer accent-[var(--accent)]"
          />

          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span>0 câu</span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--accent-text)' }}>
              Quy đổi: {result.readingScaled} / 495 điểm
            </span>
            <span>100 câu</span>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--text3)' }}>
            Thử nhanh các mốc phổ biến:
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRESETS.map((preset) => {
              const isActive =
                listeningRaw === preset.listening && readingRaw === preset.reading;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setListeningRaw(preset.listening);
                    setReadingRaw(preset.reading);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg)',
                    borderColor: isActive ? 'var(--accent)' : 'var(--border)',
                    color: isActive ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Balance Analysis */}
        <div
          className="rounded-xl p-4 border flex items-start gap-3"
          style={{
            backgroundColor:
              result.balanceStatus === 'balanced' ? 'var(--green-soft)' : 'var(--amber-soft)',
            borderColor:
              result.balanceStatus === 'balanced' ? 'var(--green-border, var(--border))' : 'var(--amber-border, var(--border))',
          }}
        >
          <Scale
            className="w-4 h-4 mt-0.5 shrink-0"
            style={{
              color:
                result.balanceStatus === 'balanced' ? 'var(--green-text)' : 'var(--amber-text)',
            }}
          />
          <div className="space-y-1 text-xs sm:text-sm leading-relaxed">
            <div className="font-bold" style={{ color: 'var(--text)' }}>
              Nhận xét cân bằng Nghe – Đọc (Chênh lệch {Math.abs(result.scoreDiff)} điểm)
            </div>
            <p style={{ color: 'var(--text2)' }}>{result.balanceAdviceVi}</p>
          </div>
        </div>
      </div>

      {/* Right: Instant Result Card + CEFR + Recommended WordNest Band + CTA */}
      <div className="lg:col-span-5 bg-warm-card rounded-2xl p-5 sm:p-6 space-y-5 border" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Khung Châu Âu: {result.cefr.labelVi}</span>
          </span>
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text3)' }}>
            Tổng đúng {result.totalRaw}/200 câu
          </span>
        </div>

        {/* Big Score Readout */}
        <div className="space-y-2">
          <div className="flex items-baseline gap-2">
            <span
              data-testid="toeic-total-score"
              className="font-serif-display text-5xl sm:text-6xl font-bold tabular-nums tracking-tight"
              style={{ color: 'var(--text)' }}
            >
              {result.totalScaled}
            </span>
            <span className="text-sm font-semibold" style={{ color: 'var(--text3)' }}>
              / 990 điểm
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(3, totalPct)}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>

          <p className="text-xs sm:text-sm leading-relaxed pt-1" style={{ color: 'var(--text2)' }}>
            {result.cefr.summaryVi}
          </p>
        </div>

        {/* Section Breakdown Bars */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className="rounded-xl p-3 border space-y-1.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text3)' }}>
              Listening (Nghe)
            </div>
            <div
              data-testid="toeic-listening-score"
              className="font-serif-display text-2xl font-bold tabular-nums"
              style={{ color: 'var(--blue-text)' }}
            >
              {result.listeningScaled}
              <span className="text-xs font-normal ml-0.5" style={{ color: 'var(--text3)' }}>
                /495
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(2, listeningPct)}%`, backgroundColor: 'var(--blue)' }}
              />
            </div>
          </div>

          <div
            className="rounded-xl p-3 border space-y-1.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text3)' }}>
              Reading (Đọc)
            </div>
            <div
              data-testid="toeic-reading-score"
              className="font-serif-display text-2xl font-bold tabular-nums"
              style={{ color: 'var(--accent-text)' }}
            >
              {result.readingScaled}
              <span className="text-xs font-normal ml-0.5" style={{ color: 'var(--text3)' }}>
                /495
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(2, readingPct)}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          </div>
        </div>

        {/* Recommended WordNest Band */}
        <div
          className="rounded-xl p-4 border space-y-2"
          style={{
            backgroundColor: 'var(--zone-tint, var(--bg))',
            borderColor: 'var(--zone-border, var(--border))',
          }}
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
            <Compass className="w-3.5 h-3.5" />
            <span>Mốc đề WordNest phù hợp với bạn</span>
          </div>
          <div className="text-base font-bold" style={{ color: 'var(--text)' }}>
            {result.recommendation.titleVi}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {result.recommendation.targetDescriptionVi}
          </p>
          <p className="text-xs font-medium inline-flex items-start gap-1.5" style={{ color: 'var(--accent-text)' }}>
            <Target className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{result.recommendation.suggestedActionVi}</span>
          </p>
        </div>

        {/* Action CTAs */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <Link
            href={tryFreeHref}
            data-testid="calculator-cta-try-free"
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>Làm thử Bộ 1 miễn phí</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/bang-gia"
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold border inline-flex items-center justify-center transition-colors hover:opacity-85"
            style={{
              borderColor: 'var(--border2)',
              backgroundColor: 'var(--bg)',
              color: 'var(--text)',
            }}
          >
            Xem lộ trình &amp; gói học
          </Link>
        </div>

        {/* Optional 30-day Roadmap Email Capture */}
        <div
          data-testid="calculator-roadmap-email-box"
          className="rounded-xl p-3.5 border space-y-2.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text)' }}>
            <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <span>Nhận Lộ trình TOEIC 30 ngày qua email (miễn phí)</span>
          </div>
          {roadmapStatus === 'sent' ? (
            <div
              className="flex items-start gap-2 text-xs leading-relaxed font-medium"
              style={{ color: 'var(--green-text)' }}
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{roadmapFeedback}</span>
            </div>
          ) : (
            <form onSubmit={handleSendRoadmap} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={roadmapEmail}
                onChange={(e) => {
                  setRoadmapEmail(e.target.value);
                  if (roadmapStatus === 'error') {
                    setRoadmapStatus('idle');
                    setRoadmapFeedback('');
                  }
                }}
                placeholder="Email của bạn (VD: minh@gmail.com)"
                aria-label="Nhập email để nhận lộ trình TOEIC 30 ngày"
                required
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              />
              <button
                type="submit"
                disabled={roadmapStatus === 'submitting'}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60 shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
              >
                {roadmapStatus === 'submitting' ? 'Đang gửi...' : 'Gửi lộ trình'}
              </button>
            </form>
          )}
          {roadmapStatus === 'error' && roadmapFeedback && (
            <p className="text-[11px] font-medium" style={{ color: 'var(--red-text, #B91C1C)' }}>
              {roadmapFeedback}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
