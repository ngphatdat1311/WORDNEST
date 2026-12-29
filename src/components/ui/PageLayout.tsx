'use client';

import React from 'react';
import { Check } from 'lucide-react';

export interface PageHeaderProps {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  /** Render a clean bottom border below the header when no tab strip sits underneath */
  bottomBorder?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  bottomBorder = false,
  className = '',
  children,
}: PageHeaderProps) {
  return (
    <header
      className={`space-y-3.5 ${bottomBorder ? 'pb-4 border-b' : ''} ${className}`}
      style={bottomBorder ? { borderColor: 'var(--border)' } : undefined}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1 min-w-0">
          {eyebrow}
          <h1 className="wn-heading-page">{title}</h1>
          {subtitle && (
            <div className="text-xs sm:text-[13.5px] leading-relaxed" style={{ color: 'var(--text2)' }}>
              {subtitle}
            </div>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export interface PageTabItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string;
  testId?: string;
}

export interface PageTabsProps<T extends string = string> {
  tabs: readonly PageTabItem<T>[];
  activeId: T | null;
  onSelect: (id: T) => void;
  ariaLabel: string;
  /** 'grid-mobile' renders equal columns on <sm and flex row on >=sm; 'scroll' scrolls horizontally */
  mobileLayout?: 'grid-mobile' | 'scroll';
  className?: string;
}

export function PageTabs<T extends string = string>({
  tabs,
  activeId,
  onSelect,
  ariaLabel,
  mobileLayout = 'scroll',
  className = '',
}: PageTabsProps<T>) {
  const containerClass =
    mobileLayout === 'grid-mobile'
      ? `border-b grid ${
          tabs.length === 4
            ? 'grid-cols-4'
            : tabs.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2'
        } sm:flex sm:items-center sm:gap-2`
      : 'border-b flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar';

  return (
    <div
      className={`${containerClass} ${className}`}
      style={{ borderColor: 'var(--border)' }}
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={tab.testId}
            onClick={() => onSelect(tab.id)}
            className="relative px-2 sm:px-3 py-2.5 text-[11.5px] sm:text-[13.5px] inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0"
            style={{
              color: active ? 'var(--accent-text)' : 'var(--text2)',
              fontWeight: active ? 600 : 500,
            }}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            {tab.shortLabel ? (
              <>
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </>
            ) : (
              <span>{tab.label}</span>
            )}
            {tab.badge && (
              <span
                className="hidden sm:inline text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg2)',
                  color: active ? 'var(--accent-text)' : 'var(--text3)',
                }}
              >
                {tab.badge}
              </span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1.5 sm:inset-x-2 bottom-0 h-[2px] rounded-full"
                style={{ backgroundColor: 'var(--accent)' }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface FilterChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
  /** Show an explicit checkmark when selected so selection never relies on color alone */
  showCheck?: boolean;
  count?: number;
}

export function FilterChip({
  selected,
  showCheck = true,
  count,
  className = '',
  style,
  children,
  ...rest
}: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${className}`}
      style={{
        backgroundColor: selected ? 'var(--accent)' : 'var(--bg)',
        borderColor: selected ? 'var(--accent)' : 'var(--border)',
        color: selected ? 'var(--accent-fg)' : 'var(--text2)',
        ...style,
      }}
      {...rest}
    >
      {selected && showCheck && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
      {typeof count === 'number' && count > 0 && (
        <span
          className="text-[10px] font-bold px-1.5 py-0.2 rounded-full tabular-nums"
          style={{
            backgroundColor: selected ? 'rgba(255,255,255,0.22)' : 'var(--accent)',
            color: '#FFFFFF',
          }}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}
