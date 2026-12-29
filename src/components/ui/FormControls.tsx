'use client';

import React, { useId, useState } from 'react';
import { AlertCircle, Check, Eye, EyeOff, Search, X } from 'lucide-react';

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

export interface SearchInputProps extends Omit<TextInputProps, 'type'> {
  onClear?: () => void;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput({ value, onClear, className = '', ...rest }, ref) {
    const hasValue = typeof value === 'string' ? value.length > 0 : Boolean(value);
    return (
      <div className={`relative ${className}`}>
        <Search
          className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--text3)' }}
          aria-hidden="true"
        />
        <TextInput
          ref={ref}
          type="search"
          value={value}
          className={`pl-9 ${hasValue && onClear ? 'pr-9' : ''}`}
          {...rest}
        />
        {hasValue && onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer hover:bg-[var(--bg2)] transition-colors"
            style={{ color: 'var(--text3)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }
);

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

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
  className = '',
}: SwitchProps) {
  const autoId = useId();
  const controlId = id || autoId;

  return (
    <div className={`inline-flex items-center gap-3 ${disabled ? 'opacity-50' : ''} ${className}`}>
      <button
        id={controlId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed"
        style={{
          backgroundColor: checked ? 'var(--accent)' : 'var(--bg3)',
          borderColor: checked ? 'var(--accent)' : 'var(--border2)',
        }}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
      {(label || description) && (
        <label htmlFor={controlId} className="cursor-pointer select-none space-y-0.5">
          {label && (
            <span className="block text-sm font-medium leading-snug" style={{ color: 'var(--text)' }}>
              {label}
            </span>
          )}
          {description && (
            <span className="block text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
              {description}
            </span>
          )}
        </label>
      )}
    </div>
  );
}

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  id,
  className = '',
}: CheckboxProps) {
  const autoId = useId();
  const controlId = id || autoId;

  return (
    <label
      htmlFor={controlId}
      className={`inline-flex items-center gap-2.5 select-none ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`}
    >
      <input
        id={controlId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <span
        aria-hidden="true"
        className="w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)]"
        style={{
          backgroundColor: checked ? 'var(--accent)' : 'var(--card)',
          borderColor: checked ? 'var(--accent)' : 'var(--border2)',
          color: '#FFFFFF',
        }}
      >
        {checked && <Check className="w-3 h-3 stroke-[2.75]" />}
      </span>
      {label && (
        <span className="text-xs sm:text-[13px] font-medium" style={{ color: 'var(--text)' }}>
          {label}
        </span>
      )}
    </label>
  );
}
