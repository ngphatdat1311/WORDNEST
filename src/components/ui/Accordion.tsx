'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AccordionItem {
  id?: string;
  question: React.ReactNode;
  answer: React.ReactNode;
}

export interface AccordionProps {
  items: readonly AccordionItem[];
  defaultOpenIndex?: number | null;
  className?: string;
}

export function Accordion({
  items,
  defaultOpenIndex = 0,
  className = '',
}: AccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);

  return (
    <div className={`divide-y rounded-[var(--radius-card)] border overflow-hidden ${className}`} style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.id ?? idx} style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="w-full min-h-[48px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
            >
              <span className="text-sm sm:text-[15px] font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                {item.question}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                style={{ color: 'var(--accent-text)' }}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div
                className="px-4 sm:px-5 pb-4 text-sm leading-relaxed"
                style={{ color: 'var(--text2)' }}
              >
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
