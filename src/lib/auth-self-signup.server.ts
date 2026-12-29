import crypto from 'node:crypto';
import {
  dbCreateUser,
  dbFindUserByEmail,
  dbFindUserByGoogleSub,
  dbFindUserByUsername,
  dbMarkUserLogin,
  dbUpdateUser,
  isValidPassword,
  normalizeEmail,
  type AuthUserRecord,
} from './auth-db.server.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const GOOGLE_OAUTH_STATE_COOKIE = 'wn_google_oauth_state';
export const ADMIN_GOOGLE_OAUTH_BLOCKED_MSG =
  'Tài khoản Quản trị viên bắt buộc đăng nhập bằng mật khẩu & xác thực 2 lớp (2FA).';

export function isValidEmailAddress(raw: string): boolean {
  const clean = normalizeEmail(raw);
  return clean.length <= 160 && EMAIL_RE.test(clean);
}

/**
 * Generates a unique, valid WordNest username (`^[a-z0-9_.-]{3,32}$`) from an email address.
 */
export async function generateUniqueUsernameFromEmail(email: string): Promise<string> {
  const localPart = normalizeEmail(email).split('@')[0] || 'hocvien';
  const cleaned = localPart
    .replace(/[^a-z0-9_.-]/g, '')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 22);
  const base = cleaned.length >= 3 ? cleaned : `hv_${cleaned || 'user'}`;

  if (!(await dbFindUserByUsername(base))) {
    return base;
  }
  for (let i = 0; i < 12; i++) {
    const suffix = crypto.randomInt(100, 9999);
    const candidate = `${base.slice(0, 25)}_${suffix}`;
    if (!(await dbFindUserByUsername(candidate))) {
      return candidate;
    }
  }
  return `hv_${crypto.randomBytes(5).toString('hex')}`;
}

export async function completeEmailRegistration(params: {
  email: string;
  displayName: string;
  password: string;
}): Promise<AuthUserRecord> {
  const email = normalizeEmail(params.email);
  if (!isValidEmailAddress(email)) {
    throw new Error('Địa chỉ email chưa hợp lệ.');
  }
  const existing = await dbFindUserByEmail(email);
  if (existing) {
    throw new Error('Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng nhập.');
  }
  const displayName = String(params.displayName || '').trim().slice(0, 60);
  if (displayName.length < 2) {
    throw new Error('Tên hiển thị cần dài tối thiểu 2 ký tự.');
  }
  if (!isValidPassword(params.password)) {
    throw new Error('Mật khẩu cần dài từ 6 đến 128 ký tự.');
  }

  const username = await generateUniqueUsernameFromEmail(email);
  const created = await dbCreateUser({
    username,
    displayName,
    password: params.password,
    role: 'learner',
    actor: 'self_signup',
    email,
    emailVerified: true,
    planTier: 'free',
  });
  await dbMarkUserLogin(created.id, created.username, 'Tạo tài khoản mới qua Email OTP.', 'register');
  return created;
}

export async function completePasswordResetByEmail(params: {
  email: string;
  newPassword: string;
}): Promise<AuthUserRecord> {
  const email = normalizeEmail(params.email);
  if (!isValidEmailAddress(email)) {
    throw new Error('Địa chỉ email chưa hợp lệ.');
  }
  if (!isValidPassword(params.newPassword)) {
    throw new Error('Mật khẩu mới cần dài từ 6 đến 128 ký tự.');
  }
  const user = await dbFindUserByEmail(email);
  if (!user) {
    throw new Error('Không tìm thấy tài khoản gắn với email này.');
  }
  if (user.role === 'admin') {
    throw new Error(
      'Tài khoản Quản trị viên không được phép đặt lại mật khẩu qua Email OTP.'
    );
  }
  if (user.disabled) {
    throw new Error('Tài khoản này đang bị tạm khóa. Vui lòng liên hệ hỗ trợ WordNest.');
  }
  return dbUpdateUser({
    userId: user.id,
    actor: user.username,
    actorId: user.id,
    newPassword: params.newPassword,
  });
}

export async function findOrCreateGoogleUser(params: {
  googleSub: string;
  email: string;
  displayName?: string;
}): Promise<{ user: AuthUserRecord; isNewUser: boolean }> {
  const sub = String(params.googleSub || '').trim();
  const email = normalizeEmail(params.email);
  if (!sub || !isValidEmailAddress(email)) {
    throw new Error('Thông tin tài khoản Google không đầy đủ.');
  }

  const bySub = await dbFindUserByGoogleSub(sub);
  if (bySub) {
    if (bySub.role === 'admin') {
      throw new Error(ADMIN_GOOGLE_OAUTH_BLOCKED_MSG);
    }
    if (bySub.disabled) {
      throw new Error('Tài khoản này đang bị tạm khóa. Vui lòng liên hệ hỗ trợ WordNest.');
    }
    await dbMarkUserLogin(bySub.id, bySub.username, 'Đăng nhập nhanh bằng Google.', 'google_login');
    return { user: bySub, isNewUser: false };
  }

  const byEmail = await dbFindUserByEmail(email);
  if (byEmail) {
    if (byEmail.role === 'admin') {
      throw new Error(ADMIN_GOOGLE_OAUTH_BLOCKED_MSG);
    }
    if (byEmail.disabled) {
      throw new Error('Tài khoản này đang bị tạm khóa. Vui lòng liên hệ hỗ trợ WordNest.');
    }
    // Security: NEVER overwrite an existing different Google `sub` (prevents recycled-email account takeover)
    if (byEmail.googleSub && byEmail.googleSub !== sub) {
      throw new Error(
        'Email này đã liên kết với một tài khoản Google khác. Vui lòng đăng nhập bằng mật khẩu hoặc liên hệ hỗ trợ.'
      );
    }
    // Security: If this account was pre-provisioned (e.g. Teacher CSV import with temporary password),
    // rotate passwordHash on Google link so any previously issued temporary password is immediately invalidated.
    const shouldInvalidateTempPassword = Boolean(byEmail.mustChangePassword);
    const linked = await dbUpdateUser({
      userId: byEmail.id,
      actor: byEmail.username,
      actorId: byEmail.id,
      googleSub: sub,
      emailVerified: true,
      ...(shouldInvalidateTempPassword
        ? {
            newPassword: crypto.randomBytes(24).toString('base64url'),
            mustChangePassword: false,
          }
        : {}),
    });
    await dbMarkUserLogin(linked.id, linked.username, 'Liên kết & đăng nhập nhanh bằng Google.', 'google_login');
    return { user: linked, isNewUser: false };
  }

  const username = await generateUniqueUsernameFromEmail(email);
  const displayName =
    String(params.displayName || '').trim().slice(0, 60) || email.split('@')[0] || 'Học viên WordNest';
  const randomPassword = crypto.randomBytes(24).toString('base64url');
  const created = await dbCreateUser({
    username,
    displayName,
    password: randomPassword,
    role: 'learner',
    actor: 'google_oauth',
    email,
    emailVerified: true,
    googleSub: sub,
    planTier: 'free',
  });
  await dbMarkUserLogin(created.id, created.username, 'Tạo tài khoản mới qua Google 1 chạm.', 'google_register');
  return { user: created, isNewUser: true };
}
