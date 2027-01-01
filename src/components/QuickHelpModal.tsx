'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  HelpCircle,
  Search,
  Target,
  Wrench,
  X,
} from 'lucide-react';
import { SUPPORT_EMAIL } from '@/lib/app-config';
import {
  GUIDED_TOURS,
  QUICK_HELP_ITEMS,
  type GuidedTourId,
} from '@/lib/guided-tour';
import { useDialogA11y } from '@/lib/use-focus-trap';

interface TroubleshootingTip {
  id: string;
  tag: string;
  question: string;
  answer: string;
  keywords: string;
}

const TROUBLESHOOTING_TIPS: readonly TroubleshootingTip[] = [
  {
    id: 'fix-otp',
    tag: 'OTP',
    question: 'Không nhận được mã OTP xác nhận email?',
    answer:
      'Hãy kiểm tra mục Thư rác (Spam) hoặc Quảng cáo, đợi 60 giây rồi bấm Gửi lại mã. Nếu email trường/cơ quan chặn thư tự động, bạn có thể đổi sang Gmail cá nhân hoặc đăng nhập bằng tên đăng nhập đã tạo.',
    keywords: 'otp email ma xac nhan khong gui thu rac spam dang ky dang nhap',
  },
  {
    id: 'fix-payos',
    tag: 'PayOS',
    question: 'Đã chuyển khoản VietQR (PayOS) nhưng chưa thấy lên gói?',
    answer: `Hệ thống tự đối soát sau 5–30 giây khi bạn chuyển đúng số tiền và nội dung trên mã QR. Bạn hãy bấm nút "Tôi đã chuyển khoản — Kiểm tra ngay" ngay trên màn hình chờ VietQR PayOS để đối soát tức thì. Nếu sau 2 phút vẫn chưa cập nhật, hãy tải lại trang hoặc mở Hồ sơ tài khoản; vẫn chưa thấy hãy gửi mã đơn hàng và ảnh biên lai về email hỗ trợ ${SUPPORT_EMAIL} để kích hoạt ngay.`,
    keywords: 'payos vietqr chuyen khoan thanh toan chua len goi kich hoat don hang',
  },
  {
    id: 'fix-devices',
    tag: 'Thiết bị',
    question: 'Báo vượt quá giới hạn thiết bị đăng nhập?',
    answer:
      'Gói Trải Nghiệm dùng đồng thời tối đa 2 thiết bị, các gói trả phí tối đa 3 thiết bị. Bạn chỉ cần vào Hồ sơ & Cài đặt → mục Thiết bị đang đăng nhập, bấm "Đăng xuất thiết bị cũ" là có thể đăng nhập máy mới ngay.',
    keywords: 'thiet bi may tinh dien thoai gioi han dang xuat vuot qua 2 3',
  },
  {
    id: 'fix-audio',
    tag: 'Audio',
    question: 'Không nghe thấy tiếng đề Listening hoặc giọng Cô My?',
    answer:
      'Kiểm tra âm lượng loa/tai nghe, tắt công tắc im lặng trên điện thoại rồi bấm lại trực tiếp nút Phát (trình duyệt cần thao tác chạm trực tiếp để mở âm thanh). Nếu mạng yếu, chờ 2–3 giây để bộ đệm tải xong đoạn nghe.',
    keywords: 'audio am thanh loa tieng nghe listening giong co my khong phat mute',
  },
] as const;

function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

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
  const [searchQuery, setSearchQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(open, dialogRef);

  const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);

  const filteredFaqItems = useMemo(() => {
    if (!normalizedQuery) return QUICK_HELP_ITEMS;
    return QUICK_HELP_ITEMS.filter((item) =>
      normalizeSearchText(`${item.question} ${item.answer}`).includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredTroubleshootingTips = useMemo(() => {
    if (!normalizedQuery) return TROUBLESHOOTING_TIPS;
    return TROUBLESHOOTING_TIPS.filter((tip) =>
      normalizeSearchText(`${tip.tag} ${tip.question} ${tip.answer} ${tip.keywords}`).includes(
        normalizedQuery
      )
    );
  }, [normalizedQuery]);

  const totalMatches = filteredFaqItems.length + filteredTroubleshootingTips.length;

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

  if (!open || typeof document === 'undefined') return null;

  const currentTour = GUIDED_TOURS[activeTourId];

  return createPortal(
    <div
      className="fixed inset-0 m-0 z-[60] flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--backdrop)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        data-testid="quick-help-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Hướng dẫn nhanh WordNest"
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
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer hover:opacity-85 shrink-0"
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
                <span>Test đầu vào 3 phút</span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                10 câu ngắn để gợi ý đúng trình độ &amp; lộ trình học
              </p>
            </button>
          </div>

          {/* Instant Search Bar for Quick Help & Troubleshooting */}
          <div className="space-y-2">
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text3)' }}
              />
              <input
                type="search"
                data-testid="quick-help-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nhanh: OTP, PayOS, Thiết bị, Audio, Cô My..."
                aria-label="Tìm nhanh câu hỏi và mẹo xử lý lỗi"
                className="w-full min-h-[40px] pl-9 pr-8 py-2 rounded-xl border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--text3)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['OTP', 'PayOS', 'Thiết bị', 'Audio'] as const).map((chip) => {
                const isSelected = normalizedQuery === normalizeSearchText(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setSearchQuery(isSelected ? '' : chip)}
                    className="px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                      color: isSelected ? 'var(--accent-text)' : 'var(--text2)',
                    }}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          {totalMatches === 0 ? (
            <div
              className="rounded-2xl border p-4 text-center space-y-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <p className="text-xs font-semibold">
                Không tìm thấy mục nào khớp với &ldquo;{searchQuery.trim()}&rdquo;
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Thử tìm bằng từ khóa ngắn hơn như OTP, PayOS, Thiết bị, Audio hoặc xem trang Hướng dẫn đầy đủ.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-semibold underline cursor-pointer"
                style={{ color: 'var(--accent-text)' }}
              >
                Xóa từ khóa tìm kiếm
              </button>
            </div>
          ) : (
            <>
              {/* 4 Common Troubleshooting Tips (OTP, PayOS, Devices, Audio) */}
              {filteredTroubleshootingTips.length > 0 && (
                <div className="space-y-2">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
                    style={{ color: 'var(--text3)' }}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Xử lý nhanh 4 lỗi thường gặp
                  </p>
                  <div className="space-y-1.5">
                    {filteredTroubleshootingTips.map((tip) => {
                      const isOpen = Boolean(normalizedQuery) || openFaqId === tip.id;
                      return (
                        <div
                          key={tip.id}
                          className="rounded-xl border overflow-hidden"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenFaqId(openFaqId === tip.id ? null : tip.id)}
                            className="w-full min-h-[40px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
                            style={{ color: 'var(--text)' }}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                }}
                              >
                                {tip.tag}
                              </span>
                              <span className="truncate sm:whitespace-normal">{tip.question}</span>
                            </span>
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
                              {tip.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tour Picker & Quick Help FAQ */}
              {filteredFaqItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                    Mẹo sử dụng thường gặp
                  </p>
                  <div className="space-y-1.5">
                    {filteredFaqItems.map((item) => {
                      const isOpen = Boolean(normalizedQuery) || openFaqId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border overflow-hidden"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenFaqId(openFaqId === item.id ? null : item.id)}
                            className="w-full min-h-[40px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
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
              )}
            </>
          )}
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
            onClick={onClose}
            className="font-medium cursor-pointer hover:underline"
            style={{ color: 'var(--text2)' }}
          >
            Đóng (Esc)
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
