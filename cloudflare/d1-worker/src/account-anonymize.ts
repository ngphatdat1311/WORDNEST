import crypto from 'node:crypto';
import { isAdminOwner } from '../../../src/lib/admin-rbac.ts';
import { hashPasswordPbkdf2 } from '../../../src/lib/shared-auth-core.ts';
import { mapUserRow, writeAuditLogSafe } from './helpers.ts';
import { ensureSchema } from './schema.ts';
import type { D1Database, D1PreparedStatement, UserRow } from './types.ts';

export async function checkCanAnonymizeUserD1(
  db: D1Database,
  targetUser: UserRow
): Promise<{ allowed: true } | { allowed: false; error: string }> {
  if (targetUser.role === 'admin' && !targetUser.disabled) {
    const { results: adminRows } = await db
      .prepare(
        "SELECT id, role, disabled, admin_scopes FROM users WHERE role = 'admin' AND disabled = 0"
      )
      .all();
    const otherActiveAdmins = adminRows
      .filter((r) => String(r.id) !== targetUser.id)
      .map((r) => mapUserRow(r));

    if (otherActiveAdmins.length === 0) {
      return {
        allowed: false,
        error: 'Không thể tự xóa tài khoản Quản trị viên (Admin) cuối cùng đang hoạt động.',
      };
    }

    if (isAdminOwner(targetUser)) {
      const remainingOwners = otherActiveAdmins.filter((u) => isAdminOwner(u));
      if (remainingOwners.length === 0) {
        return {
          allowed: false,
          error: 'Không thể tự xóa Chủ hệ thống (Owner) cuối cùng đang hoạt động.',
        };
      }
    }
  }
  return { allowed: true };
}

/**
 * Anonymizes a user account in D1 while preserving FK-linked financial records (`orders`)
 * for statutory accounting retention (Law on Accounting 10-year rule) with zero remaining PII.
 */
export async function anonymizeUserD1(
  db: D1Database,
  targetUser: UserRow,
  auditAction: 'account_self_delete' | 'admin_anonymize_user' = 'account_self_delete'
): Promise<{ anonymizedUsername: string; updatedAt: string }> {
  await ensureSchema(db);
  const now = new Date().toISOString();
  const suffix = crypto.randomBytes(6).toString('hex');
  const anonymizedUsername = `deleted_${suffix}`;
  // Rotating password_hash dynamically rotates session `pv` so every active JWT is rejected immediately.
  const rotatedPasswordHash = await hashPasswordPbkdf2(crypto.randomBytes(24).toString('base64url'));
  const targetEmail = targetUser.email ? targetUser.email.trim().toLowerCase() : '';

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `UPDATE users
            SET username = ?,
                display_name = 'Tài khoản đã xóa',
                role = 'learner',
                password_hash = ?,
                disabled = 1,
                must_change_password = 0,
                totp_enabled = 0,
                totp_secret = NULL,
                totp_recovery_hashes = NULL,
                email = NULL,
                email_verified = 0,
                google_sub = NULL,
                club_name = NULL,
                admin_scopes = NULL,
                last_login_at = NULL,
                updated_at = ?
          WHERE id = ?`
      )
      .bind(anonymizedUsername, rotatedPasswordHash, now, targetUser.id),
    db.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(targetUser.id),
    db.prepare('DELETE FROM user_devices WHERE user_id = ?').bind(targetUser.id),
    db.prepare('DELETE FROM ai_usage_logs WHERE user_id = ?').bind(targetUser.id),
    db.prepare('DELETE FROM quota_counters WHERE user_id = ?').bind(targetUser.id),
    db.prepare('DELETE FROM quota_turn_dedup WHERE user_id = ?').bind(targetUser.id),
    db.prepare('DELETE FROM used_totp_codes WHERE user_id = ?').bind(targetUser.id),
    db.prepare('DELETE FROM admin_idempotency_keys WHERE actor_id = ?').bind(targetUser.id),
    db
      .prepare(
        "UPDATE subscriptions SET status = 'cancelled', club_name = NULL, updated_at = ? WHERE user_id = ? AND status = 'active'"
      )
      .bind(now, targetUser.id),
    db
      .prepare("UPDATE question_feedback SET username = 'deleted', user_id = NULL WHERE user_id = ?")
      .bind(targetUser.id),
    db
      .prepare(
        "UPDATE teacher_class_members SET display_name = 'Tài khoản đã xóa', email = '', username = 'deleted', status = 'revoked', granted_club_entitlement = 0 WHERE user_id = ?"
      )
      .bind(targetUser.id),
    db
      .prepare(
        "UPDATE chat_messages SET body = '[Tin nhắn đã ẩn do người dùng xóa tài khoản]' WHERE sender_id = ?"
      )
      .bind(targetUser.id),
    db
      .prepare(
        `UPDATE chat_conversations
            SET last_message_preview = ''
          WHERE last_message_sender_id = ?
             OR (last_message_sender_id IS NULL AND id IN (SELECT conversation_id FROM chat_participants WHERE user_id = ?))`
      )
      .bind(targetUser.id, targetUser.id),
    db.prepare('DELETE FROM chat_participants WHERE user_id = ?').bind(targetUser.id),
    db
      .prepare('DELETE FROM chat_user_blocks WHERE blocker_id = ? OR blocked_id = ?')
      .bind(targetUser.id, targetUser.id),
    db
      .prepare('DELETE FROM chat_friend_requests WHERE requester_id = ? OR addressee_id = ?')
      .bind(targetUser.id, targetUser.id),
    db
      .prepare('DELETE FROM chat_friendships WHERE user_low_id = ? OR user_high_id = ?')
      .bind(targetUser.id, targetUser.id),
    db.prepare("UPDATE chat_reports SET note = '' WHERE reporter_id = ?").bind(targetUser.id),
  ];

  if (targetEmail) {
    statements.push(
      db.prepare('DELETE FROM email_otps WHERE LOWER(email) = LOWER(?)').bind(targetEmail),
      db.prepare('DELETE FROM waitlist WHERE LOWER(email) = LOWER(?)').bind(targetEmail),
      db
        .prepare(
          "UPDATE teacher_class_members SET display_name = 'Tài khoản đã xóa', email = '', username = 'deleted', status = 'revoked', granted_club_entitlement = 0 WHERE LOWER(email) = LOWER(?)"
        )
        .bind(targetEmail)
    );
  }

  await db.batch(statements);

  // Never store old email, display_name, or original username inside the audit trail.
  await writeAuditLogSafe(
    db,
    anonymizedUsername,
    auditAction,
    anonymizedUsername,
    'Tài khoản đã được xóa & ẩn danh hóa; giữ nguyên chứng từ giao dịch ẩn danh theo quy định kế toán.'
  );

  return { anonymizedUsername, updatedAt: now };
}
