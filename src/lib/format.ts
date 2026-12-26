/**
 * Shared formatting helpers for currency (VND) and byte sizes across WordNest UI.
 */

const VND_FORMATTER = new Intl.NumberFormat('vi-VN');

export interface FormatVndOptions {
  /** When true, negative inputs are clamped to `0đ` (useful for order totals). */
  clampNonNegative?: boolean;
}

/** Format an amount in Vietnamese Dong (e.g. `199000` -> `"199.000đ"`). */
export function formatVnd(amount: number, options?: FormatVndOptions): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe);
  const value = options?.clampNonNegative ? Math.max(0, rounded) : rounded;
  return `${VND_FORMATTER.format(value)}đ`;
}

/** Format a byte count into a human-readable string (`B`, `KB`, `MB`, `GB`). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Format a byte count specifically in megabytes with 1 decimal place (e.g. download progress). */
export function formatBytesMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
