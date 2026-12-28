import type { PlanTier } from '@/lib/auth-db.server';

export interface AdminUserOption {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'teacher' | 'club_leader' | 'learner';
  planTier?: PlanTier;
}

export interface AdminCommercialCockpitProps {
  users: AdminUserOption[];
  canBilling?: boolean;
  canContent?: boolean;
  initialSubTab?: CockpitSubTab;
  initialOrderFilter?: 'all' | 'paid' | 'pending';
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onRefreshOverview?: () => void;
}

export type CockpitSubTab = 'revenue' | 'coupons' | 'feedback' | 'waitlist';

export const REASON_LABELS_VI: Record<string, string> = {
  wrong_answer: 'Nghi sai đáp án',
  typo_display: 'Lỗi chính tả / hiển thị',
  audio_image_mismatch: 'Lệch audio / tranh',
  other: 'Góp ý khác',
};

export const TIER_LABELS_VI: Record<string, string> = {
  free: 'Trải Nghiệm',
  self_study: 'Tự Học',
  pro: 'Gia Sư Pro',
  club: 'Lớp / CLB',
};

export function formatShortTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/csv;charset=utf-8;'
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, leading tab/CR)
 * before RFC-4180 CSV double-quote escaping.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedLead = raw.replace(/^[\x00-\x20]+/, '');
  const needsNeutralize = /^[\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedLead);
  const safe = needsNeutralize ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
