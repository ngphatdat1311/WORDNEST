import type { AdminScope } from '../admin-rbac.ts';
import type {
  SharedPlanTier,
  SharedPublicUser,
  SharedSessionPayload,
  SharedTwoFactorChallengePayload,
  SharedTwoFactorSetupPayload,
  SharedUserRole,
} from '../shared-auth-core.ts';

export {
  DEVICE_COOKIE_NAME,
  MAX_ACTIVE_DEVICES_PER_USER,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  SESSION_SHORT_TTL_SEC,
} from '../shared-auth-core.ts';

export type UserRole = SharedUserRole;
export type StorageBackendMode = 'cloudflare_d1' | 'local_file';
export type PlanTier = SharedPlanTier;

export interface AuthUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
  disabled: boolean;
  mustChangePassword?: boolean;
  totpEnabled?: boolean;
  totpSecret?: string | null;
  totpRecoveryHashes?: string[];
  email?: string | null;
  emailVerified?: boolean;
  googleSub?: string | null;
  planTier?: PlanTier;
  planExpiresAt?: string | null;
  clubName?: string | null;
  adminScopes?: AdminScope[] | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
}

export type StoredAuthUser = AuthUserRecord;
export type PublicAuthUser = SharedPublicUser;

export interface UserProgressRecord {
  userId: string;
  payloadJson: string;
  wordsCount: number;
  examsCount: number;
  lessonsCount: number;
  streakCount: number;
  payloadBytes: number;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface UserDeviceRecord {
  id: string;
  userId: string;
  deviceLabel: string;
  browser: string;
  os: string;
  lastActiveAt: string;
  createdAt: string;
}

export type UserDevice = UserDeviceRecord;

export interface AccountPlanSummary {
  tier: 'free' | 'self_study' | 'pro' | 'club' | 'admin';
  label: string;
  badgeText: string;
  expiresAt: string | null;
  tutorQuotaUsed: number;
  tutorQuotaLimit: number;
  tutorQuotaPeriod: 'ngày' | 'tháng';
  canUsePersonalKey: boolean;
}

export interface LocalDbFile {
  version: number;
  sessionSecret: string;
  users: AuthUserRecord[];
  progress: Record<string, UserProgressRecord>;
  auditLogs: AuditLogEntry[];
  devices?: Record<string, UserDeviceRecord[]>;
}

export type SessionPayload = SharedSessionPayload;
export type TwoFactorChallengePayload = SharedTwoFactorChallengePayload;
export type TwoFactorSetupPayload = SharedTwoFactorSetupPayload;

export class ProgressConflictError extends Error {
  readonly status = 409;
  readonly conflict = true;
  readonly currentUpdatedAt: string | null;
  readonly currentPayloadJson: string | null;

  constructor(params: {
    message?: string;
    currentUpdatedAt: string | null;
    currentPayloadJson: string | null;
  }) {
    super(params.message || 'Dữ liệu trên máy chủ vừa được thiết bị khác cập nhật.');
    this.name = 'ProgressConflictError';
    this.currentUpdatedAt = params.currentUpdatedAt;
    this.currentPayloadJson = params.currentPayloadJson;
  }
}

export class CloudGatewayHttpError extends Error {
  status: number;
  retryAfter?: string;
  constructor(message: string, status: number, retryAfter?: string) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}
