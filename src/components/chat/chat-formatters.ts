import type { ChatConversationDTO } from '@/lib/chat-types';

export function formatRelativeTimeVi(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 45_000) return 'Vừa xong';
  if (diffMs < 3600_000) return `${Math.max(1, Math.floor(diffMs / 60_000))} phút`;
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

export function formatMessageClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function getLocalDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateDividerVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const msgKey = getLocalDayKey(iso);
  if (msgKey === getLocalDayKey(now.toISOString())) return 'Hôm nay';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (msgKey === getLocalDayKey(yesterday.toISOString())) return 'Hôm qua';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function isWithinMinutes(isoA: string, isoB: string, minutes: number): boolean {
  const a = new Date(isoA).getTime();
  const b = new Date(isoB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return Math.abs(b - a) <= minutes * 60_000;
}

export function getQuietRoleTag(conv: ChatConversationDTO): string | null {
  if (conv.kind === 'class_group') return 'Lớp học';
  if (conv.peer?.role === 'admin' || conv.kind === 'support') return 'Admin hỗ trợ';
  if (conv.peer?.role === 'teacher') return 'Giáo viên';
  if (conv.peer?.role === 'club_leader') return 'Chủ nhiệm CLB';
  return null;
}

export function getThreadSubtitle(conv: ChatConversationDTO): string {
  if (conv.kind === 'class_group') return 'Phòng chat lớp học';
  if (conv.peer?.role === 'admin' || conv.kind === 'support') return 'Hỗ trợ WordNest';
  if (conv.peer) {
    return `@${conv.peer.username} · ${conv.peer.relationLabel}`;
  }
  return 'Cuộc trò chuyện học tập';
}

export function makeClientMessageId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `cmsg_${Date.now().toString(36)}_${rand}`;
}
