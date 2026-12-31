/**
 * WordNest Cloudflare D1 Worker — Shared Chat Types, Constants & Authorization Helpers
 */

import {
  buildFriendPairKey,
  sanitizeChatContentRef,
  type ChatContentRef,
  type ChatConversationKind,
  type ChatMessageDTO,
} from '../../../../src/lib/chat-types.ts';
import {
  hasAdminScope,
  sanitizeAdminScopes,
  type AdminScope,
} from '../../../../src/lib/admin-rbac.ts';
import { isValidUserRole, type SharedUserRole } from '../../../../src/lib/shared-auth-core.ts';
import { jsonResponse } from '../helpers.ts';
import type { D1Database } from '../types.ts';

export interface MinimalUserRow {
  id: string;
  username: string;
  display_name: string;
  role: string;
  disabled: number;
  club_name: string | null;
  admin_scopes?: string | null;
  adminScopes?: AdminScope[] | null;
}

export interface ChatConversationRow {
  id: string;
  kind: ChatConversationKind;
  direct_key: string | null;
  class_id: string | null;
  title: string;
  created_by: string;
  last_message_id: string | null;
  last_message_preview: string;
  last_message_sender_id: string | null;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatParticipantRow {
  conversation_id: string;
  user_id: string;
  member_role: 'member' | 'teacher' | 'admin';
  last_read_message_id: string | null;
  last_read_at: string | null;
  joined_at: string;
  left_at: string | null;
}

export interface ChatMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_display_name?: string;
  sender_role?: string;
  body: string;
  client_msg_id: string | null;
  ref_type: string | null;
  ref_id: string | null;
  ref_title: string | null;
  ref_meta_json: string | null;
  created_at: string;
}

export interface ChatReportRow {
  id: string;
  reporter_id: string;
  reporter_display_name?: string;
  reported_user_id: string;
  reported_display_name?: string;
  conversation_id: string | null;
  message_id: string | null;
  reason: string;
  note: string;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export const MAX_CHAT_SEND_PER_MIN = 20;
export const MAX_CHAT_CREATE_PER_10M = 20;
export const MAX_CHAT_REPORT_PER_10M = 5;
export const MAX_CHAT_FRIEND_LOOKUP_PER_10M = 15;
export const MAX_CHAT_FRIEND_REQ_PER_10M = 10;
export const MAX_CHAT_FRIEND_ACTION_PER_10M = 30;
export const MAX_CHAT_JSON_BYTES = 1024 * 1024;
export const SAFE_DIRECT_PEER_REASON_CLASS_ENDED =
  'Hai tài khoản hiện không còn kết bạn hoặc chung lớp học/CLB nào nên không thể gửi thêm tin nhắn mới (vẫn xem được lịch sử cũ).';
export const SAFE_DIRECT_PEER_REASON_SUPPORT_ENDED =
  'Cuộc trò chuyện hỗ trợ này hiện không còn quản trị viên đang hoạt động.';

export async function areFriendsD1(
  db: D1Database,
  userA: string,
  userB: string
): Promise<boolean> {
  const { pairKey } = buildFriendPairKey(userA, userB);
  const row = await db
    .prepare('SELECT 1 AS ok FROM chat_friendships WHERE pair_key = ?')
    .bind(pairKey)
    .first<{ ok?: number }>();
  return Boolean(row);
}

export async function getUserByLowerUsernameD1(
  db: D1Database,
  usernameLower: string
): Promise<MinimalUserRow | null> {
  if (!usernameLower) return null;
  const row = await db
    .prepare(
      'SELECT id, username, display_name, role, disabled, club_name FROM users WHERE LOWER(username) = ? LIMIT 1'
    )
    .bind(usernameLower)
    .first<MinimalUserRow>();
  return row || null;
}

export async function clearFriendshipAndPendingRequestsD1(
  db: D1Database,
  userA: string,
  userB: string
): Promise<void> {
  const { pairKey } = buildFriendPairKey(userA, userB);
  const now = new Date().toISOString();
  await db.batch([
    db.prepare('DELETE FROM chat_friendships WHERE pair_key = ?').bind(pairKey),
    db
      .prepare(
        `UPDATE chat_friend_requests
         SET status = 'cancelled', responded_at = ?, updated_at = ?
         WHERE pair_key = ? AND status = 'pending'`
      )
      .bind(now, now, pairKey),
  ]);
}

export function hasAdminClassOpsD1(actor: MinimalUserRow): boolean {
  if (toRole(actor.role) !== 'admin') return false;
  const scopes =
    actor.adminScopes !== undefined ? actor.adminScopes : sanitizeAdminScopes(actor.admin_scopes);
  return hasAdminScope({ role: 'admin', adminScopes: scopes }, 'class_ops');
}

export function hasAdminSupportChatD1(actor: MinimalUserRow): boolean {
  if (toRole(actor.role) !== 'admin') return false;
  const scopes =
    actor.adminScopes !== undefined ? actor.adminScopes : sanitizeAdminScopes(actor.admin_scopes);
  return hasAdminScope(
    { role: 'admin', adminScopes: scopes },
    ['support', 'class_ops', 'content_ops']
  );
}

export async function isAdminIdWithClassOpsD1(db: D1Database, actorId: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT role, admin_scopes FROM users WHERE id = ? LIMIT 1')
    .bind(actorId)
    .first<{ role?: string; admin_scopes?: string | null }>();
  if (!row || toRole(row.role) !== 'admin') return false;
  return hasAdminScope(
    { role: 'admin', adminScopes: sanitizeAdminScopes(row.admin_scopes) },
    'class_ops'
  );
}

export async function checkDirectSendEligibilityD1(
  db: D1Database,
  conv: ChatConversationRow,
  actorId: string,
  actorRole: SharedUserRole,
  peerId: string,
  peerRole: SharedUserRole,
  peerDisabled: boolean
): Promise<{ allowed: boolean; reason: string | null; relationLabel?: string }> {
  if (peerDisabled) {
    return { allowed: false, reason: 'Tài khoản người nhận hiện không còn hoạt động.' };
  }
  const hasActiveAdmin = actorRole === 'admin' || peerRole === 'admin';
  if (conv.kind === 'support') {
    if (!hasActiveAdmin) {
      return { allowed: false, reason: SAFE_DIRECT_PEER_REASON_SUPPORT_ENDED };
    }
    return {
      allowed: true,
      reason: null,
      relationLabel: peerRole === 'admin' ? 'Hỗ trợ WordNest' : 'Hỗ trợ tài khoản',
    };
  }
  if (conv.kind === 'direct') {
    if (hasActiveAdmin) {
      return { allowed: true, reason: null, relationLabel: 'Hỗ trợ WordNest' };
    }
    const [isFriend, rel] = await Promise.all([
      areFriendsD1(db, actorId, peerId),
      getSharedClassRelationD1(db, actorId, peerId),
    ]);
    if (isFriend) {
      return { allowed: true, reason: null, relationLabel: 'Bạn bè trên WordNest' };
    }
    if (!rel.allowed) {
      return {
        allowed: false,
        reason: SAFE_DIRECT_PEER_REASON_CLASS_ENDED,
        relationLabel: 'Đã ngừng kết nối',
      };
    }
    return { allowed: true, reason: null, relationLabel: rel.relationLabel };
  }
  // Future class_group: verify active membership in teacher_classes (Admin requires `class_ops` or `owner`)
  if (conv.kind === 'class_group' && conv.class_id) {
    if (actorRole === 'admin' && (await isAdminIdWithClassOpsD1(db, actorId))) {
      return { allowed: true, reason: null };
    }
    const inClass = await db
      .prepare(
        `SELECT 1 AS ok
         FROM teacher_classes c
         WHERE c.id = ?
           AND (
             c.owner_user_id = ?
             OR EXISTS(
               SELECT 1 FROM teacher_class_members m
               WHERE m.class_id = c.id AND m.status = 'active' AND m.user_id = ?
             )
           )`
      )
      .bind(conv.class_id, actorId, actorId)
      .first<{ ok?: number }>();
    if (!inClass) {
      return {
        allowed: false,
        reason: 'Bạn không còn là thành viên hoạt động của lớp học này.',
      };
    }
  }
  return { allowed: true, reason: null };
}

export async function hasClassGroupReadAccessD1(
  db: D1Database,
  conv: ChatConversationRow,
  actorId: string,
  actorRole: SharedUserRole
): Promise<boolean> {
  if (conv.kind !== 'class_group' || !conv.class_id) return true;
  if (actorRole === 'admin' && (await isAdminIdWithClassOpsD1(db, actorId))) return true;
  const inClass = await db
    .prepare(
      `SELECT 1 AS ok
       FROM teacher_classes c
       WHERE c.id = ?
         AND (
           c.owner_user_id = ?
           OR EXISTS(
             SELECT 1 FROM teacher_class_members m
             WHERE m.class_id = c.id AND m.status = 'active' AND m.user_id = ?
           )
         )`
    )
    .bind(conv.class_id, actorId, actorId)
    .first<{ ok?: number }>();
  return Boolean(inClass);
}

export function toRole(raw: unknown): SharedUserRole {
  return isValidUserRole(raw) ? raw : 'learner';
}

export function toMemberRole(role: SharedUserRole): 'member' | 'teacher' | 'admin' {
  if (role === 'admin') return 'admin';
  if (role === 'teacher' || role === 'club_leader') return 'teacher';
  return 'member';
}

export async function readBoundedJson(
  request: Request
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_CHAT_JSON_BYTES) {
    return { ok: false, response: jsonResponse({ error: 'Nội dung yêu cầu vượt quá giới hạn cho phép.' }, 413) };
  }
  if (!raw.trim()) {
    return { ok: true, data: {} };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, response: jsonResponse({ error: 'Dữ liệu JSON không hợp lệ.' }, 400) };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, response: jsonResponse({ error: 'Không thể phân tích dữ liệu JSON.' }, 400) };
  }
}

export async function getUserByIdD1(db: D1Database, userId: string): Promise<MinimalUserRow | null> {
  if (!userId) return null;
  const row = await db
    .prepare(
      'SELECT id, username, display_name, role, disabled, club_name, admin_scopes FROM users WHERE id = ?'
    )
    .bind(userId)
    .first<MinimalUserRow>();
  if (!row) return null;
  return {
    ...row,
    adminScopes: sanitizeAdminScopes(row.admin_scopes),
  };
}

export async function findPrimarySupportAdminD1(
  db: D1Database,
  excludeUserId?: string
): Promise<MinimalUserRow | null> {
  const { results } = excludeUserId
    ? await db
        .prepare(
          `SELECT id, username, display_name, role, disabled, club_name, admin_scopes
           FROM users
           WHERE role = 'admin' AND disabled = 0 AND id <> ?
           ORDER BY CASE WHEN id = 'usr_admin' THEN 0 ELSE 1 END, created_at ASC`
        )
        .bind(excludeUserId)
        .all<MinimalUserRow>()
    : await db
        .prepare(
          `SELECT id, username, display_name, role, disabled, club_name, admin_scopes
           FROM users
           WHERE role = 'admin' AND disabled = 0
           ORDER BY CASE WHEN id = 'usr_admin' THEN 0 ELSE 1 END, created_at ASC`
        )
        .all<MinimalUserRow>();
  for (const row of results || []) {
    const hydrated: MinimalUserRow = {
      ...row,
      adminScopes: sanitizeAdminScopes(row.admin_scopes),
    };
    if (hasAdminSupportChatD1(hydrated)) {
      return hydrated;
    }
  }
  return null;
}

export async function getSharedClassRelationD1(
  db: D1Database,
  actorId: string,
  targetId: string
): Promise<{ allowed: boolean; classNames: string[]; relationLabel: string }> {
  const { results } = await db
    .prepare(
      `SELECT c.id, c.name, c.owner_user_id,
              EXISTS(
                SELECT 1 FROM teacher_class_members m
                WHERE m.class_id = c.id AND m.status = 'active' AND m.user_id = ?
              ) AS actor_member,
              EXISTS(
                SELECT 1 FROM teacher_class_members m
                WHERE m.class_id = c.id AND m.status = 'active' AND m.user_id = ?
              ) AS target_member
       FROM teacher_classes c
       WHERE (
         c.owner_user_id = ?
         OR EXISTS(
           SELECT 1 FROM teacher_class_members m
           WHERE m.class_id = c.id AND m.status = 'active' AND m.user_id = ?
         )
       )
       AND (
         c.owner_user_id = ?
         OR EXISTS(
           SELECT 1 FROM teacher_class_members m
           WHERE m.class_id = c.id AND m.status = 'active' AND m.user_id = ?
         )
       )`
    )
    .bind(actorId, targetId, actorId, actorId, targetId, targetId)
    .all<{
      id: string;
      name: string;
      owner_user_id: string;
      actor_member: number;
      target_member: number;
    }>();

  if (!results || results.length === 0) {
    return { allowed: false, classNames: [], relationLabel: '' };
  }

  const classNames = results.map((r) => String(r.name)).filter(Boolean);
  const targetOwnsAny = results.some((r) => String(r.owner_user_id) === targetId);
  const actorOwnsAny = results.some((r) => String(r.owner_user_id) === actorId);
  const label = targetOwnsAny
    ? `Giáo viên lớp ${classNames[0]}`
    : actorOwnsAny
      ? `Học viên lớp ${classNames[0]}`
      : `Bạn cùng lớp ${classNames[0]}`;

  return { allowed: true, classNames, relationLabel: label };
}

export async function getBlockPairStatusD1(
  db: D1Database,
  actorId: string,
  peerId: string
): Promise<{ isBlockedByMe: boolean; isBlockingMe: boolean }> {
  const { results } = await db
    .prepare(
      `SELECT blocker_id, blocked_id
       FROM chat_user_blocks
       WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`
    )
    .bind(actorId, peerId, peerId, actorId)
    .all<{ blocker_id: string; blocked_id: string }>();

  let isBlockedByMe = false;
  let isBlockingMe = false;
  for (const r of results || []) {
    if (r.blocker_id === actorId && r.blocked_id === peerId) isBlockedByMe = true;
    if (r.blocker_id === peerId && r.blocked_id === actorId) isBlockingMe = true;
  }
  return { isBlockedByMe, isBlockingMe };
}

export function parseStoredContentRef(row: ChatMessageRow): ChatContentRef | null {
  if (!row.ref_type || !row.ref_id || !row.ref_title) return null;
  let meta: Record<string, unknown> = {};
  if (row.ref_meta_json) {
    try {
      const parsed = JSON.parse(row.ref_meta_json);
      if (parsed && typeof parsed === 'object') meta = parsed as Record<string, unknown>;
    } catch {
      // ignore malformed meta
    }
  }
  return sanitizeChatContentRef({
    type: row.ref_type,
    id: row.ref_id,
    title: row.ref_title,
    subtitle: typeof meta.subtitle === 'string' ? meta.subtitle : undefined,
    examId: typeof meta.examId === 'string' ? meta.examId : undefined,
    questionNumber: typeof meta.questionNumber === 'number' ? meta.questionNumber : undefined,
    word: typeof meta.word === 'string' ? meta.word : undefined,
    imageDataUrl: typeof meta.imageDataUrl === 'string' ? meta.imageDataUrl : undefined,
    imageWidth: typeof meta.imageWidth === 'number' ? meta.imageWidth : undefined,
    imageHeight: typeof meta.imageHeight === 'number' ? meta.imageHeight : undefined,
    replyTo: meta.replyTo && typeof meta.replyTo === 'object' ? meta.replyTo : undefined,
  });
}

export function mapMessageRow(row: ChatMessageRow): ChatMessageDTO {
  return {
    id: String(row.id),
    conversationId: String(row.conversation_id),
    senderId: String(row.sender_id),
    senderDisplayName: String(row.sender_display_name || 'Thành viên WordNest'),
    senderRole: toRole(row.sender_role),
    body: String(row.body || ''),
    clientMessageId: row.client_msg_id ? String(row.client_msg_id) : null,
    contentRef: parseStoredContentRef(row),
    createdAt: String(row.created_at),
  };
}
