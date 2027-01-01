/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and applies RFC-4180 CSV quoting.
 */
export function serializeSafeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const trimmedLead = raw.replace(/^[\x00-\x20]+/, '');
  const safe = /^[\t\r\n]/.test(raw) || /^[=+\-@]/.test(trimmedLead) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildSafeCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(serializeSafeCsvCell).join(','),
    ...rows.map((row) => row.map(serializeSafeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}
