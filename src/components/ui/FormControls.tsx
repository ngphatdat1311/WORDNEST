'use client';

import React, { useId, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { invalid = false, className = '', style, ...rest },
  ref
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full min-h-[42px] sm:min-h-[38px] px-3 py-2 rounded-[var(--radius-control)] border text-base sm:text-sm outline-none transition-colors disabled:opacity-[var(--disabled-opacity)] ${className}`}
      style={{
        backgroundColor: 'var(--card)',
        borderColor: invalid ? 'var(--red)' : 'var(--border)',
        color: 'var(--text)',
        ...style,
      }}
      {...rest}
    />
  );
});

export interface SelectInputProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  active?: boolean;
  invalid?: boolean;
}

export const SelectInput = React.forwardRef<HTMLSelectElement, SelectInputProps>(
  function SelectInput({ active = false, invalid = false, className = '', style, children, ...rest }, ref) {
    return (
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={`min-h-[42px] sm:min-h-[38px] px-3 rounded-[var(--radius-control)] border text-sm sm:text-xs font-medium outline-none cursor-pointer transition-colors disabled:opacity-[var(--disabled-opacity)] ${className}`}
        style={{
          backgroundColor: 'var(--card)',
          borderColor: invalid ? 'var(--red)' : active ? 'var(--accent)' : 'var(--border)',
          color: 'var(--text)',
          ...style,
        }}
        {...rest}
      >
        {children}
      </select>
    );
  }
);

export function FieldError({ message, id }: { message?: string | null; id?: string }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="text-xs font-medium inline-flex items-center gap-1.5 mt-1"
      style={{ color: 'var(--red-text)' }}
    >
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export interface FormFieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  className = '',
  children,
}: FormFieldProps) {
  const autoId = useId();
  const errId = error ? `${htmlFor || autoId}-err` : undefined;
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold"
        style={{ color: 'var(--text2)' }}
      >
        {label}
        {required && (
          <span className="ml-0.5" style={{ color: 'var(--red-text)' }} aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text3)' }}>
          {hint}
        </p>
      )}
      <FieldError message={error} id={errId} />
    </div>
  );
}

export interface PasswordInputProps extends Omit<TextInputProps, 'type'> {
  visible?: boolean;
  onToggleVisible?: () => void;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ visible, onToggleVisible, className = '', ...rest }, ref) {
    const [internalVisible, setInternalVisible] = useState(false);
    const isControlled = typeof visible === 'boolean';
    const shown = isControlled ? visible : internalVisible;
    const toggle = () => {
      if (onToggleVisible) onToggleVisible();
      if (!isControlled) setInternalVisible((v) => !v);
    };

    return (
      <div className="relative">
        <TextInput
          ref={ref}
          type={shown ? 'text' : 'password'}
          className={`pr-11 ${className}`}
          {...rest}
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          aria-pressed={shown}
          className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)]"
          style={{ color: 'var(--text3)' }}
        >
          {shown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    );
  }
);
