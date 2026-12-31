import crypto from 'node:crypto';
import type { AuthUserRecord } from './auth-types';
import { isAdminOwner } from '../admin-rbac';
import { hashPassword, normalizeEmail, verifyPassword } from './auth-crypto.server';
import {
  appendLocalAudit,
  callD1Worker,
  getStorageMode,
  invalidateCloudMeCache,
  invalidateD1UsersCache,
  isCloudGatewayMode,
  readLocalDb,
  setRequestBearerToken,
  withLocalDbLock,
  writeLocalDb,
} from './auth-storage.server';

function createAuthDomainError(message: string, status: number): Error & { status: number } {
  const err = new Error(message) as Error & { status: number };
  err.status = status;
  return err;
}

export interface SelfDeleteDeps {
  dbFindUserById: (
    userId: string,
    options?: { bypassCache?: boolean }
  ) => Promise<AuthUserRecord | null>;
  dbListUsers: (bypassCache?: boolean) => Promise<AuthUserRecord[]>;
}

export async function executeSelfDeleteAccount(
  params: {
    userId: string;
    confirmation: string;
    password?: string;
    confirmEmail?: string;
  },
  deps: SelfDeleteDeps
): Promise<{ ok: true; anonymized: true }> {
  const phrase = String(params.confirmation || '').trim().toUpperCase();
  if (phrase !== 'XOA TAI KHOAN') {
    throw createAuthDomainError('Vui lòng nhập chính xác cụm từ xác nhận "XOA TAI KHOAN".', 400);
  }

  const providedPassword = typeof params.password === 'string' ? params.password : '';
  const providedEmail =
    typeof params.confirmEmail === 'string' ? normalizeEmail(params.confirmEmail) : '';

  if (isCloudGatewayMode()) {
    await callD1Worker<{ ok?: boolean; anonymized?: boolean }>('/public/account/delete', {
      method: 'POST',
      body: JSON.stringify({
        confirmation: phrase,
        ...(providedPassword ? { password: providedPassword } : {}),
        ...(providedEmail ? { confirmEmail: providedEmail } : {}),
      }),
    });
    invalidateCloudMeCache();
    setRequestBearerToken(undefined);
    return { ok: true, anonymized: true };
  }

  const verifyIdentityProof = (target: AuthUserRecord) => {
    const userEmail = target.email ? normalizeEmail(target.email) : '';
    if (target.googleSub) {
      const passwordOk = providedPassword
        ? verifyPassword(providedPassword, target.passwordHash)
        : false;
      const emailOk = Boolean(userEmail && providedEmail && providedEmail === userEmail);
      if (!passwordOk && !emailOk) {
        throw createAuthDomainError(
          'Vui lòng nhập đúng mật khẩu hoặc địa chỉ email của tài khoản Google này để xác nhận xóa.',
          400
        );
      }
      return;
    }
    if (!providedPassword || !verifyPassword(providedPassword, target.passwordHash)) {
      throw createAuthDomainError('Mật khẩu xác nhận chưa chính xác.', 400);
    }
  };

  if (getStorageMode() === 'cloudflare_d1') {
    const target = await deps.dbFindUserById(params.userId, { bypassCache: true });
    if (!target || target.disabled) {
      throw createAuthDomainError('Không tìm thấy tài khoản đang hoạt động.', 404);
    }
    verifyIdentityProof(target);
    if (target.role === 'admin') {
      const users = await deps.dbListUsers(true);
      const otherActiveAdmins = users.filter(
        (u) => u.role === 'admin' && !u.disabled && u.id !== target.id
      );
      if (otherActiveAdmins.length === 0) {
        throw createAuthDomainError(
          'Không thể tự xóa tài khoản Quản trị viên (Admin) cuối cùng đang hoạt động.',
          409
        );
      }
      if (isAdminOwner(target) && !otherActiveAdmins.some((u) => isAdminOwner(u))) {
        throw createAuthDomainError(
          'Không thể tự xóa Chủ hệ thống (Owner) cuối cùng đang hoạt động.',
          409
        );
      }
    }
    await callD1Worker<{ ok?: boolean; anonymized?: boolean }>(
      `/api/users/${encodeURIComponent(target.id)}/anonymize`,
      { method: 'POST' }
    );
    invalidateD1UsersCache();
    invalidateCloudMeCache();
    return { ok: true, anonymized: true };
  }

  return withLocalDbLock(async () => {
    const db = await readLocalDb();
    const target = db.users.find((u) => u.id === params.userId && !u.disabled);
    if (!target) {
      throw createAuthDomainError('Không tìm thấy tài khoản đang hoạt động.', 404);
    }
    verifyIdentityProof(target);

    if (target.role === 'admin') {
      const otherActiveAdmins = db.users.filter(
        (u) => u.role === 'admin' && !u.disabled && u.id !== target.id
      );
      if (otherActiveAdmins.length === 0) {
        throw createAuthDomainError(
          'Không thể tự xóa tài khoản Quản trị viên (Admin) cuối cùng đang hoạt động.',
          409
        );
      }
      if (isAdminOwner(target) && !otherActiveAdmins.some((u) => isAdminOwner(u))) {
        throw createAuthDomainError(
          'Không thể tự xóa Chủ hệ thống (Owner) cuối cùng đang hoạt động.',
          409
        );
      }
    }

    const suffix = crypto.randomBytes(6).toString('hex');
    const anonymizedUsername = `deleted_${suffix}`;
    const now = new Date().toISOString();

    target.username = anonymizedUsername;
    target.displayName = 'Tài khoản đã xóa';
    target.role = 'learner';
    target.adminScopes = null;
    target.disabled = true;
    target.mustChangePassword = false;
    target.email = null;
    target.emailVerified = false;
    target.googleSub = null;
    target.clubName = null;
    target.passwordHash = hashPassword(crypto.randomBytes(24).toString('base64url'));
    target.totpEnabled = false;
    target.totpSecret = null;
    target.totpRecoveryHashes = [];
    target.lastLoginAt = null;
    target.updatedAt = now;

    delete db.progress[target.id];
    if (db.devices) delete db.devices[target.id];

    appendLocalAudit(
      db,
      anonymizedUsername,
      'account_self_delete',
      anonymizedUsername,
      'Tài khoản đã được xóa & ẩn danh hóa; giữ nguyên chứng từ giao dịch ẩn danh theo quy định kế toán.'
    );
    await writeLocalDb(db);
    return { ok: true, anonymized: true };
  });
}
