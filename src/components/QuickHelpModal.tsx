'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  HelpCircle,
  Play,
  Target,
  X,
} from 'lucide-react';
import {
  GUIDED_TOURS,
  QUICK_HELP_ITEMS,
  type GuidedTourId,
} from '@/lib/guided-tour';
import { useDialogA11y } from '@/lib/use-focus-trap';

interface QuickHelpModalProps {
  open: boolean;
  activeTourId: GuidedTourId;
  onClose: () => void;
  onStartTour: (tourId: GuidedTourId) => void;
  onStartPlacementTest: () => void;
}

export function QuickHelpModal({
  open,
  activeTourId,
  onClose,
  onStartTour,
  onStartPlacementTest,
}: QuickHelpModalProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(QUICK_HELP_ITEMS[0]?.id ?? null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const currentTour = GUIDED_TOURS[activeTourId];

  return (
    <div
      ref={dialogRef}
      data-testid="quick-help-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'rgba(20, 17, 13, 0.52)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn nhanh WordNest"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <HelpCircle className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="font-serif-display text-lg font-semibold leading-tight">
                Hướng dẫn nhanh
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Cần gì có đó — mở lại chỉ dẫn bất cứ lúc nào
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trợ giúp"
            className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text3)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Primary Interactive Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="quick-help-start-tour-btn"
              onClick={() => {
                onClose();
                onStartTour(activeTourId);
              }}
              className="p-3.5 rounded-2xl text-left text-white cursor-pointer space-y-1 hover:opacity-92 transition-opacity"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Compass className="w-4 h-4" />
                <span>Chỉ tay trên màn hình này</span>
              </div>
              <p className="text-[11px] opacity-90 leading-relaxed">
                {currentTour.label} ({currentTour.steps.length} bước ngắn ~30 giây)
              </p>
            </button>

            <button
              type="button"
              data-testid="quick-help-placement-btn"
              onClick={() => {
                onClose();
                onStartPlacementTest();
              }}
              className="p-3.5 rounded-2xl border text-left cursor-pointer space-y-1 hover:opacity-90 transition-opacity"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border2)',
                color: 'var(--text)',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                <Target className="w-4 h-4" />
                <span>Làm bài test đầu vào</span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                10 câu trong 3 phút để xếp đúng trình độ &amp; lộ trình học
              </p>
            </button>
          </div>

          {/* Tour Picker for other screens */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
              Mẹo sử dụng thường gặp
            </p>
            <div className="space-y-1.5">
              {QUICK_HELP_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border overflow-hidden"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                      className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
                      style={{ color: 'var(--text)' }}
                    >
                      <span>{item.question}</span>
                      {isOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text3)' }} />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text3)' }} />
                      )}
                    </button>
                    {isOpen && (
                      <div
                        className="px-3.5 pb-3 text-xs leading-relaxed border-t pt-2"
                        style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                      >
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex items-center justify-between gap-3 text-xs"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <Link
            href="/huong-dan"
            className="font-semibold inline-flex items-center gap-1 hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            <span>Xem trang hướng dẫn chi tiết</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartTour(activeTourId);
            }}
            className="inline-flex items-center gap-1 font-semibold cursor-pointer"
            style={{ color: 'var(--text2)' }}
          >
            <Play className="w-3 h-3 fill-current" />
            Chạy tour ngay
          </button>
        </div>
      </div>
    </div>
  );
}
