import type { AuditLogEntry, PublicAuthUser, StorageBackendMode, UserRole } from '@/lib/auth-db.server';
import type { PlanTier } from '@/lib/auth/auth-types';

export interface AdminUserRow extends PublicAuthUser {
  stats: {
    wordsCount: number;
    examsCount: number;
    lessonsCount: number;
    streakCount: number;
    payloadBytes: number;
    syncedAt: string | null;
  };
}

export interface AdminClassSummary {
  id: string;
  name: string;
  clubName: string;
  ownerUserId: string;
  ownerName: string;
  joinCode: string;
  seatLimit: number;
  activeMembersCount: number;
  members: Array<{
    userId?: string;
    email: string;
    status: 'active' | 'revoked';
  }>;
}

export interface AdminOpsSnapshot {
  pendingOrdersCount: number;
  openFeedbackCount: number;
  openChatReportsCount: number;
  totalClassesCount: number;
  activeClassSeatsCount: number;
  classes: AdminClassSummary[];
}

export interface AdminOverviewData {
  storageMode: StorageBackendMode;
  d1WorkerUrl: string | null;
  users: AdminUserRow[];
  totals: {
    totalUsers: number;
    activeUsers: number;
    totalWords: number;
    totalExams: number;
    totalLessons: number;
    totalBytes: number;
  };
  auditLogs: AuditLogEntry[];
}

export interface SystemHealthData {
  checkedAt: string;
  storageMode: StorageBackendMode;
  d1WorkerUrl: string | null;
  d1Status: { reachable: boolean; latencyMs: number | null; detail: string };
  ai: {
    serverGeminiConfigured: boolean;
    totalKeys?: number;
    enabledKeys?: number;
    healthyKeys?: number;
  };
  catalog: {
    version: string;
    totalExams: number;
    keyedExams: number;
    unkeyedExams: number;
    latexExams: number;
    audioExams: number;
  };
  runtime: {
    nodeVersion: string;
    uptimeSec: number;
    rssMb: number;
    heapUsedMb: number;
  };
}

export type AdminSection =
  | 'overview'
  | 'commercial'
  | 'messages'
  | 'users'
  | 'telemetry'
  | 'ai_keys'
  | 'prompts'
  | 'database'
  | 'config'
  | 'system';

export interface AdminPortalShellProps {
  currentUser: PublicAuthUser;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => Promise<void>;
  onEnterLearnerMode?: () => void;
}

export type AdminShowToast = (message: string, tone?: 'default' | 'success' | 'error') => void;

export const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Tổng quan vận hành',
    subtitle: 'Tình hình học viên, trạng thái dịch vụ và các việc cần chú ý hôm nay',
  },
  commercial: {
    title: 'Doanh thu & Bán hàng',
    subtitle:
      'Theo dõi tiền về PayOS, bật gói tay khi cần, tạo mã giảm giá / mã CLB, xử lý báo lỗi câu hỏi và tải danh sách chờ',
  },
  messages: {
    title: 'Hộp thư Hỗ trợ & Tin nhắn',
    subtitle: 'Trả lời trực tiếp học viên/giáo viên và kiểm tra báo cáo vi phạm trong Tin nhắn',
  },
  telemetry: {
    title: 'Lưu lượng & Dung lượng',
    subtitle: 'Theo dõi mức sử dụng Cô My theo ngày và dung lượng lưu trữ của hệ thống',
  },
  users: {
    title: 'Học viên & Tài khoản',
    subtitle: 'Cấp mới, chỉnh sửa thông tin, phân quyền, đổi mật khẩu hoặc tạm khóa tài khoản',
  },
  database: {
    title: 'Dữ liệu & Sao lưu JSON',
    subtitle: 'Xem trực tiếp, chỉnh sửa JSON, nhập/xuất hoặc đặt lại dữ liệu của từng tài khoản',
  },
  config: {
    title: 'Cấu hình & Thông báo toàn sàn',
    subtitle:
      'Quản lý Chế độ bảo trì, Thông báo toàn hệ thống (có xem trước), Cờ tính năng và khôi phục lịch sử cấu hình',
  },
  ai_keys: {
    title: 'Khóa Gemini dùng chung',
    subtitle: 'Quản lý danh sách khóa Gemini phục vụ học viên, kiểm tra tốc độ và xoay vòng tự động',
  },
  prompts: {
    title: 'Mẫu biên soạn đề thi',
    subtitle: 'Tạo nhanh mẫu yêu cầu soạn Đề Thực Chiến chuẩn 5 bước theo 4 mức trình độ',
  },
  system: {
    title: 'Hệ thống & Nhật ký',
    subtitle: 'Bảo mật 2 lớp Admin, thông số kỹ thuật máy chủ và lịch sử thao tác quản trị',
  },
};

export function formatDateTime(iso: string | null): string {
  if (!iso) return 'Chưa có';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatUptime(sec: number): string {
  if (!sec || sec < 60) return `${Math.max(0, Math.round(sec || 0))} giây`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (hours > 0) return `${hours} giờ ${mins} phút`;
  return `${mins} phút`;
}

export function formatCountdownVn(sec: number): string {
  const safe = Math.max(0, Math.round(sec || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}g ${mins}p`;
  return `${mins} phút`;
}

export function formatCompactTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

export function getQuotaBarColor(status: 'ok' | 'warning' | 'exceeded'): string {
  if (status === 'exceeded') return 'var(--red)';
  if (status === 'warning') return '#D97706';
  return '#16A34A';
}

export function getInitials(name: string): string {
  const parts = String(name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return String(name || 'U').slice(0, 2).toUpperCase();
}

export function formatAdminRoleLabel(role: UserRole): string {
  if (role === 'admin') return 'Quản trị viên';
  if (role === 'teacher') return 'Giáo viên';
  if (role === 'club_leader') return 'Chủ nhiệm CLB';
  return 'Học viên';
}

export function formatAdminPlanLabel(tier?: PlanTier | null): string {
  if (tier === 'club') return 'Lớp Học / CLB';
  if (tier === 'pro') return 'Gia Sư Pro';
  if (tier === 'self_study') return 'Tự Học';
  return 'Trải Nghiệm';
}

/** Minimize PII in read-only overview/inspector views while keeping support identifiability */
export function maskEmailForAdmin(email?: string | null): string {
  if (!email || !email.includes('@')) return 'Chưa gắn email';
  const [local, domain] = email.split('@');
  if (!local || !domain) return 'Chưa gắn email';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

/** Read-only operational snapshot aggregated from existing Admin endpoints (safe graceful fallback) */
export async function fetchAdminOpsSnapshot(options?: {
  canCommercial?: boolean;
  canChatReports?: boolean;
  canClasses?: boolean;
}): Promise<AdminOpsSnapshot> {
  const canCommercial = options?.canCommercial !== false;
  const canChatReports = options?.canChatReports !== false;
  const canClasses = options?.canClasses !== false;
  const [comRes, repRes, clsRes] = await Promise.all([
    canCommercial
      ? fetch('/api/admin/commercial/dashboard', { cache: 'no-store' }).catch(() => null)
      : Promise.resolve(null),
    canChatReports
      ? fetch('/api/admin/chat/reports', { cache: 'no-store' }).catch(() => null)
      : Promise.resolve(null),
    canClasses
      ? fetch('/api/teacher/classes', { cache: 'no-store' }).catch(() => null)
      : Promise.resolve(null),
  ]);

  let pendingOrdersCount = 0;
  let openFeedbackCount = 0;
  if (comRes && comRes.ok) {
    const comData = (await comRes.json().catch(() => null)) as {
      dashboard?: {
        revenue?: { pendingOrdersCount?: number };
        feedback?: Array<{ status?: string }>;
      };
    } | null;
    pendingOrdersCount = Number(comData?.dashboard?.revenue?.pendingOrdersCount || 0);
    openFeedbackCount = Array.isArray(comData?.dashboard?.feedback)
      ? comData.dashboard.feedback.filter((f) => f.status === 'open').length
      : 0;
  }

  let openChatReportsCount = 0;
  if (repRes && repRes.ok) {
    const repData = (await repRes.json().catch(() => null)) as {
      reports?: Array<{ status?: string }>;
    } | null;
    openChatReportsCount = Array.isArray(repData?.reports)
      ? repData.reports.filter((r) => r.status === 'open').length
      : 0;
  }

  const classes: AdminClassSummary[] = [];
  let activeClassSeatsCount = 0;
  if (clsRes && clsRes.ok) {
    const clsData = (await clsRes.json().catch(() => null)) as {
      classes?: Array<{
        id?: string;
        name?: string;
        clubName?: string;
        ownerUserId?: string;
        ownerName?: string;
        joinCode?: string;
        seatLimit?: number;
        members?: Array<{ userId?: string; email?: string; status?: string }>;
      }>;
    } | null;
    for (const c of Array.isArray(clsData?.classes) ? clsData.classes : []) {
      const members = Array.isArray(c.members)
        ? c.members.map((m) => ({
            userId: m.userId ? String(m.userId) : undefined,
            email: String(m.email || ''),
            status: (m.status === 'revoked' ? 'revoked' : 'active') as 'active' | 'revoked',
          }))
        : [];
      const activeCount = members.filter((m) => m.status === 'active').length;
      activeClassSeatsCount += activeCount;
      classes.push({
        id: String(c.id || ''),
        name: String(c.name || ''),
        clubName: String(c.clubName || ''),
        ownerUserId: String(c.ownerUserId || ''),
        ownerName: String(c.ownerName || ''),
        joinCode: String(c.joinCode || ''),
        seatLimit: Number(c.seatLimit || 30),
        activeMembersCount: activeCount,
        members,
      });
    }
  }

  return {
    pendingOrdersCount,
    openFeedbackCount,
    openChatReportsCount,
    totalClassesCount: classes.length,
    activeClassSeatsCount,
    classes,
  };
}
