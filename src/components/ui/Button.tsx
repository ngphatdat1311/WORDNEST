'use client';

import React from 'react';
import Link, { type LinkProps } from 'next/link';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'soft'
  | 'outline'
  | 'ghost'
  | 'success'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon-sm' | 'icon' | 'icon-lg';

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[34px] sm:min-h-[32px] px-3 py-1.5 rounded-[var(--radius-control)] text-xs gap-1.5',
  md: 'min-h-[40px] sm:min-h-[38px] px-4 py-2 rounded-[var(--radius-control)] text-[13px] gap-1.5',
  lg: 'min-h-[44px] px-5 py-2.5 rounded-[var(--radius-control)] text-sm gap-2',
  'icon-sm': 'w-[34px] h-[34px] min-w-[34px] min-h-[34px] p-1.5 rounded-[var(--radius-control)]',
  icon: 'w-10 h-10 sm:w-9 sm:h-9 min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] p-2 rounded-[var(--radius-control)]',
  'icon-lg': 'w-11 h-11 min-w-[44px] min-h-[44px] p-2.5 rounded-[var(--radius-control)]',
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
    color: 'var(--text)',
  },
  tertiary: {
    backgroundColor: 'var(--accent-soft)',
    borderColor: 'var(--zone-border)',
    color: 'var(--accent-text)',
  },
  soft: {
    backgroundColor: 'var(--accent-soft)',
    borderColor: 'var(--zone-border)',
    color: 'var(--accent-text)',
  },
  outline: {
    backgroundColor: 'transparent',
    borderColor: 'var(--border2)',
    color: 'var(--text)',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    color: 'var(--text2)',
  },
  success: {
    backgroundColor: 'var(--green)',
    borderColor: 'var(--green)',
    color: '#FFFFFF',
  },
  danger: {
    backgroundColor: 'var(--red)',
    borderColor: 'var(--red)',
    color: '#FFFFFF',
  },
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border font-semibold hover:brightness-95 active:scale-[0.985] shadow-xs',
  secondary: 'border font-semibold hover:bg-[var(--card-hover)] hover:border-[var(--border2)] active:scale-[0.985]',
  tertiary: 'border font-semibold hover:brightness-95 active:scale-[0.985]',
  soft: 'border font-semibold hover:brightness-95 active:scale-[0.985]',
  outline: 'border font-semibold hover:bg-[var(--bg2)] active:scale-[0.985]',
  ghost: 'border font-medium hover:bg-[var(--bg2)] hover:text-[var(--text)]',
  success: 'border font-semibold hover:brightness-95 active:scale-[0.985] shadow-xs',
  danger: 'border font-semibold hover:brightness-95 active:scale-[0.985] shadow-xs',
};

export function getButtonClassName({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  className = '',
}: ButtonStyleOptions = {}): string {
  return `inline-flex items-center justify-center whitespace-nowrap leading-none select-none transition-[transform,background-color,border-color,color,box-shadow,filter,opacity] duration-150 cursor-pointer disabled:opacity-[var(--disabled-opacity)] disabled:cursor-not-allowed disabled:active:scale-100 ${
    SIZE_CLASSES[size]
  } ${VARIANT_CLASSES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`.trim();
}

export function getButtonStyle(
  variant: ButtonVariant = 'secondary',
  style?: React.CSSProperties
): React.CSSProperties {
  return {
    ...VARIANT_STYLES[variant],
    ...style,
  };
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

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
      className={getButtonClassName({ variant, size, fullWidth, className })}
      style={getButtonStyle(variant, style)}
      {...rest}
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
});

export interface ButtonLinkProps
  extends LinkProps,
    Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  className = '',
  style,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      className={getButtonClassName({ variant, size, fullWidth, className })}
      style={getButtonStyle(variant, style)}
      {...rest}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </Link>
  );
}
