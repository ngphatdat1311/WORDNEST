'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

export interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  testId?: string;
  className?: string;
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  itemLabel = 'mục',
  onPageChange,
  testId,
  className = '',
}: PaginationBarProps) {
  if (totalPages <= 1 && totalItems <= pageSize) return null;

  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  return (
    <nav
      aria-label="Phân trang"
      data-testid={testId}
      className={`flex flex-wrap items-center justify-between gap-3 pt-3 border-t ${className}`}
      style={{ borderColor: 'var(--border)' }}
    >
      <p className="text-xs wn-metric" style={{ color: 'var(--text3)' }}>
        Hiển thị <strong style={{ color: 'var(--text)' }}>{start}–{end}</strong> / {totalItems} {itemLabel}
      </p>
      <div className="inline-flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
        >
          Trước
        </Button>
        <span
          className="px-2.5 py-1 text-xs font-semibold wn-metric rounded-lg"
          style={{ backgroundColor: 'var(--bg2)', color: 'var(--text)' }}
        >
          {safePage} / {totalPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
        >
          Sau
        </Button>
      </div>
    </nav>
  );
}
