'use client';

import React from 'react';
import { AlertCircle } from 'lucide-react';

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
      className={`w-full min-h-[40px] sm:min-h-[36px] px-3 py-2 rounded-[var(--radius-control)] border text-sm sm:text-xs outline-none transition-colors disabled:opacity-[var(--disabled-opacity)] ${className}`}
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
        className={`h-9 px-3 rounded-[var(--radius-control)] border text-xs font-medium outline-none cursor-pointer transition-colors disabled:opacity-[var(--disabled-opacity)] ${className}`}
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
