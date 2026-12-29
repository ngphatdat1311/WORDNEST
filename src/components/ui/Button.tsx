'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] sm:min-h-[32px] px-3 py-1.5 rounded-[var(--radius-control)] text-xs gap-1.5',
  md: 'min-h-[40px] sm:min-h-[36px] px-3.5 py-2 rounded-[var(--radius-control)] text-xs gap-1.5',
  lg: 'min-h-[44px] px-5 py-2.5 rounded-[var(--radius-control)] text-sm gap-2',
  icon: 'min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] p-2 rounded-[var(--radius-control)]',
};

const VARIANT_STYLES: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    backgroundColor: 'var(--accent)',
    borderColor: 'var(--accent)',
    color: 'var(--accent-fg)',
  },
  secondary: {
    backgroundColor: 'var(--card)',
    borderColor: 'var(--border)',
    color: 'var(--text2)',
  },
  soft: {
    backgroundColor: 'var(--accent-soft)',
    borderColor: 'var(--border2)',
    color: 'var(--accent-text)',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    color: 'var(--text2)',
  },
  danger: {
    backgroundColor: 'var(--red)',
    borderColor: 'var(--red)',
    color: '#FFFFFF',
  },
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border font-semibold hover:opacity-92 shadow-xs',
  secondary: 'border font-semibold hover:bg-black/[0.025]',
  soft: 'border font-semibold hover:opacity-90',
  ghost: 'border font-medium hover:bg-black/[0.04]',
  danger: 'border font-semibold hover:opacity-92 shadow-xs',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    disabled,
    type = 'button',
    className = '',
    style,
    children,
    ...rest
  },
  ref
) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center whitespace-nowrap transition-all cursor-pointer disabled:opacity-[var(--disabled-opacity)] disabled:cursor-not-allowed ${
        SIZE_CLASSES[size]
      } ${VARIANT_CLASSES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      style={{
        ...VARIANT_STYLES[variant],
        ...style,
      }}
      {...rest}
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
});
