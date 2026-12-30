/**
 * WordNest Cloudflare D1 Worker — In-App Learning Chat Routes
 * - Zero-Secret Cloud Gateway (`/public/chat/*`): authenticated via `authenticateBearerUser`,
 *   deriving `actor` strictly from the verified Bearer session token (never trusting client userId).
 * - Server-to-Server API (`/api/chat/*`): protected by `authorizeAdminRequest` (Worker secret or Admin Bearer),
 *   called by Next.js server after verifying the user's session cookie (`requireAuthenticatedUser`).
 *
 * Authorization policy (Phase 1):
 *  - Every active user may message an active Admin (`support` thread).
 *  - Admin may message any active non-disabled user (`support` thread).
 *  - Teacher / Club Leader and active class members (`teacher_class_members.status = 'active'` with linked `user_id`)
 *    may message each other (`direct` thread).
 *  - Active classmates sharing at least one `teacher_classes` room may message each other (`direct` thread).
 *  - Strangers outside shared classes cannot start or message each other (no open global directory).
 *  - All reads, writes, and read-receipts verify active membership in `chat_participants`.
 *  - Mutual block enforcement (`chat_user_blocks`) stops new sends in 1-1 conversations while preserving safety reports.
 */

import {
  buildDirectConversationKey,
  buildFriendPairKey,
  buildMessagePreview,
  CHAT_LIMITS,
  formatRoleBadgeLabel,
  isValidChatReportReason,
  isValidChatReportStatus,
  isValidFriendRequestAction,
  normalizeFriendHandleQuery,
  sanitizeChatContentRef,
  sanitizeChatMessageBody,
  sanitizeClientMessageId,
  sanitizeFriendRequestNote,
  sanitizeReportNote,
  type ChatBlockEntry,
  type ChatClassRoomSummary,
  type ChatContentRef,
  type ChatConversationDTO,
  type ChatConversationKind,
  type ChatFriendDTO,
  type ChatFriendLookupResult,
  type ChatFriendRequestAction,
  type ChatFriendRequestDTO,
  type ChatFriendRelationshipState,
  type ChatMessageDTO,
  type ChatPeerSummary,
  type ChatReportDTO,
  type ChatReportStatus,
} from '../../../src/lib/chat-types.ts';
import {
  hasAdminScope,
  sanitizeAdminScopes,
  type AdminScope,
} from '../../../src/lib/admin-rbac.ts';
import { isValidUserRole, randomHexWeb, type SharedUserRole } from '../../../src/lib/shared-auth-core.ts';
import {
  authenticateBearerUser,
  authErrorResponse,
  checkRateLimitPersistent,
  jsonResponse,
  recordRateFailurePersistent,
} from './helpers.ts';
import { ensureSchema } from './schema.ts';
import type { AdminAuthResult, D1Database, D1PreparedStatement, Env } from './types.ts';

interface MinimalUserRow {
  id: string;
  username: string;
  display_name: string;
  role: string;
  disabled: number;
  club_name: string | null;
  admin_scopes?: string | null;
  adminScopes?: AdminScope[] | null;
}

interface ChatConversationRow {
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

interface ChatParticipantRow {
  conversation_id: string;
  user_id: string;
  member_role: 'member' | 'teacher' | 'admin';
  last_read_message_id: string | null;
  last_read_at: string | null;
  joined_at: string;
  left_at: string | null;
}

interface ChatMessageRow {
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

interface ChatReportRow {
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

const MAX_CHAT_SEND_PER_MIN = 20;
const MAX_CHAT_CREATE_PER_10M = 20;
const MAX_CHAT_REPORT_PER_10M = 5;
const MAX_CHAT_FRIEND_LOOKUP_PER_10M = 15;
const MAX_CHAT_FRIEND_REQ_PER_10M = 10;
const MAX_CHAT_FRIEND_ACTION_PER_10M = 30;
const MAX_CHAT_JSON_BYTES = 16 * 1024;
const SAFE_DIRECT_PEER_REASON_CLASS_ENDED =
  'Hai tài khoản hiện không còn kết bạn hoặc chung lớp học/CLB nào nên không thể gửi thêm tin nhắn mới (vẫn xem được lịch sử cũ).';
const SAFE_DIRECT_PEER_REASON_SUPPORT_ENDED =
  'Cuộc trò chuyện hỗ trợ này hiện không còn quản trị viên đang hoạt động.';

async function areFriendsD1(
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

async function getUserByLowerUsernameD1(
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

async function clearFriendshipAndPendingRequestsD1(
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

function hasAdminClassOpsD1(actor: MinimalUserRow): boolean {
  if (toRole(actor.role) !== 'admin') return false;
  const scopes =
    actor.adminScopes !== undefined ? actor.adminScopes : sanitizeAdminScopes(actor.admin_scopes);
  return hasAdminScope({ role: 'admin', adminScopes: scopes }, 'class_ops');
}

function hasAdminSupportChatD1(actor: MinimalUserRow): boolean {
  if (toRole(actor.role) !== 'admin') return false;
  const scopes =
    actor.adminScopes !== undefined ? actor.adminScopes : sanitizeAdminScopes(actor.admin_scopes);
  return hasAdminScope(
    { role: 'admin', adminScopes: scopes },
    ['support', 'class_ops', 'content_ops']
  );
}

async function isAdminIdWithClassOpsD1(db: D1Database, actorId: string): Promise<boolean> {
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

async function checkDirectSendEligibilityD1(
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

async function hasClassGroupReadAccessD1(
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

function toRole(raw: unknown): SharedUserRole {
  return isValidUserRole(raw) ? raw : 'learner';
}

function toMemberRole(role: SharedUserRole): 'member' | 'teacher' | 'admin' {
  if (role === 'admin') return 'admin';
  if (role === 'teacher' || role === 'club_leader') return 'teacher';
  return 'member';
}

async function readBoundedJson(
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

async function getUserByIdD1(db: D1Database, userId: string): Promise<MinimalUserRow | null> {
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

async function findPrimarySupportAdminD1(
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

async function getSharedClassRelationD1(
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

async function getBlockPairStatusD1(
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

function parseStoredContentRef(row: ChatMessageRow): ChatContentRef | null {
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
  });
}

function mapMessageRow(row: ChatMessageRow): ChatMessageDTO {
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

async function listEligibleClassRoomsD1(
  db: D1Database,
  actor: MinimalUserRow
): Promise<ChatClassRoomSummary[]> {
  const { results: clsRows } =
    hasAdminClassOpsD1(actor)
      ? await db
          .prepare(
            `SELECT c.id, c.name, c.club_name, c.owner_name,
                    (SELECT COUNT(*) FROM teacher_class_members m WHERE m.class_id = c.id AND m.status = 'active') AS member_cnt,
                    (SELECT cc.id FROM chat_conversations cc WHERE cc.direct_key = 'class_group:' || c.id LIMIT 1) AS conv_id
             FROM teacher_classes c
             ORDER BY c.updated_at DESC
             LIMIT 60`
          )
          .all<{
            id: string;
            name: string;
            club_name: string;
            owner_name: string;
            member_cnt?: number;
            conv_id?: string | null;
          }>()
      : await db
          .prepare(
            `SELECT DISTINCT c.id, c.name, c.club_name, c.owner_name,
                    (SELECT COUNT(*) FROM teacher_class_members m2 WHERE m2.class_id = c.id AND m2.status = 'active') AS member_cnt,
                    (SELECT cc.id FROM chat_conversations cc WHERE cc.direct_key = 'class_group:' || c.id LIMIT 1) AS conv_id
             FROM teacher_classes c
             LEFT JOIN teacher_class_members m
               ON m.class_id = c.id AND m.status = 'active' AND m.user_id = ?
             WHERE c.owner_user_id = ? OR m.user_id = ?
             ORDER BY c.updated_at DESC
             LIMIT 40`
          )
          .bind(actor.id, actor.id, actor.id)
          .all<{
            id: string;
            name: string;
            club_name: string;
            owner_name: string;
            member_cnt?: number;
            conv_id?: string | null;
          }>();

  return (clsRows || []).map((row) => ({
    classId: String(row.id),
    className: String(row.name),
    clubName: String(row.club_name || row.name),
    ownerName: String(row.owner_name || 'Giáo viên'),
    memberCount: Number(row.member_cnt || 0),
    conversationId: row.conv_id ? String(row.conv_id) : null,
  }));
}

async function listEligibleContactsD1(
  db: D1Database,
  actor: MinimalUserRow
): Promise<{
  contacts: ChatPeerSummary[];
  blockedUsers: ChatBlockEntry[];
  classRooms: ChatClassRoomSummary[];
}> {
  const { results: blockRows } = await db
    .prepare(
      `SELECT b.blocker_id, b.blocked_id, b.created_at, u.username, u.display_name, u.role
       FROM chat_user_blocks b
       LEFT JOIN users u ON u.id = b.blocked_id
       WHERE b.blocker_id = ? OR b.blocked_id = ?`
    )
    .bind(actor.id, actor.id)
    .all<{
      blocker_id: string;
      blocked_id: string;
      created_at: string;
      username?: string;
      display_name?: string;
      role?: string;
    }>();

  const blockedByMeSet = new Set<string>();
  const blockedUsers: ChatBlockEntry[] = [];
  for (const b of blockRows || []) {
    if (b.blocker_id === actor.id) {
      blockedByMeSet.add(b.blocked_id);
      if (b.username) {
        blockedUsers.push({
          blockedUserId: b.blocked_id,
          username: String(b.username),
          displayName: String(b.display_name || b.username),
          role: toRole(b.role),
          createdAt: String(b.created_at),
        });
      }
    }
  }

  const contactMap = new Map<string, ChatPeerSummary>();

  const upsertContact = (
    u: MinimalUserRow,
    relationLabel: string,
    className?: string
  ) => {
    if (u.id === actor.id || Number(u.disabled) === 1) return;
    const existing = contactMap.get(u.id);
    if (existing) {
      if (className && !existing.classNames?.includes(className)) {
        existing.classNames = [...(existing.classNames || []), className];
      }
      return;
    }
    contactMap.set(u.id, {
      id: u.id,
      username: u.username,
      displayName: u.display_name,
      role: toRole(u.role),
      clubName: u.club_name || null,
      relationLabel,
      ...(className ? { classNames: [className] } : {}),
      isBlockedByMe: blockedByMeSet.has(u.id),
      isBlockingMe: false,
    });
  };

  if (hasAdminSupportChatD1(actor)) {
    const { results: allUsers } = await db
      .prepare(
        `SELECT id, username, display_name, role, disabled, club_name
         FROM users
         WHERE disabled = 0 AND id <> ?
         ORDER BY CASE role WHEN 'teacher' THEN 0 WHEN 'club_leader' THEN 1 WHEN 'learner' THEN 2 ELSE 3 END,
                  updated_at DESC
         LIMIT 120`
      )
      .bind(actor.id)
      .all<MinimalUserRow>();
    for (const u of allUsers || []) {
      upsertContact(u, formatRoleBadgeLabel(toRole(u.role)));
    }
  } else {
    // 1. Primary Admin Support contact
    const supportAdmin = await findPrimarySupportAdminD1(db, actor.id);
    if (supportAdmin) {
      upsertContact(supportAdmin, 'Hỗ trợ kỹ thuật & học tập WordNest');
    }

    // 1b. Accepted direct friends
    const { results: friendRows } = await db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.role, u.disabled, u.club_name
         FROM chat_friendships f
         INNER JOIN users u
           ON u.id = CASE WHEN f.user_low_id = ? THEN f.user_high_id ELSE f.user_low_id END
         WHERE (f.user_low_id = ? OR f.user_high_id = ?) AND u.disabled = 0
         ORDER BY f.created_at DESC`
      )
      .bind(actor.id, actor.id, actor.id)
      .all<MinimalUserRow>();
    for (const f of friendRows || []) {
      upsertContact(f, 'Bạn bè trên WordNest');
    }

    // 2. Classes owned by actor -> all active linked members
    const { results: ownedMembers } = await db
      .prepare(
        `SELECT DISTINCT u.id, u.username, u.display_name, u.role, u.disabled, u.club_name, c.name AS class_name
         FROM teacher_classes c
         INNER JOIN teacher_class_members m ON m.class_id = c.id AND m.status = 'active' AND m.user_id IS NOT NULL
         INNER JOIN users u ON u.id = m.user_id AND u.disabled = 0
         WHERE c.owner_user_id = ? AND u.id <> ?`
      )
      .bind(actor.id, actor.id)
      .all<MinimalUserRow & { class_name: string }>();

    for (const row of ownedMembers || []) {
      upsertContact(row, `Học viên lớp ${row.class_name}`, row.class_name);
    }

    // 3. Classes where actor is an active member -> class owner (teacher/club_leader) + active classmates
    const { results: memberClasses } = await db
      .prepare(
        `SELECT DISTINCT c.id, c.name, c.owner_user_id
         FROM teacher_classes c
         INNER JOIN teacher_class_members m ON m.class_id = c.id
         WHERE m.status = 'active' AND m.user_id = ?`
      )
      .bind(actor.id)
      .all<{ id: string; name: string; owner_user_id: string }>();

    // BE-10: Batch owner & classmate queries via IN (...) instead of 2K sequential queries (eliminates N+1)
    const classList = memberClasses || [];
    if (classList.length > 0) {
      const ownerIds = Array.from(
        new Set(classList.map((c) => c.owner_user_id).filter((id) => Boolean(id) && id !== actor.id))
      );
      if (ownerIds.length > 0) {
        const ownerMap = new Map<string, MinimalUserRow>();
        for (let i = 0; i < ownerIds.length; i += 80) {
          const chunk = ownerIds.slice(i, i + 80);
          const ownerPh = chunk.map(() => '?').join(',');
          const { results: owners } = await db
            .prepare(
              `SELECT id, username, display_name, role, disabled, club_name, admin_scopes
               FROM users WHERE disabled = 0 AND id IN (${ownerPh})`
            )
            .bind(...chunk)
            .all<MinimalUserRow>();
          for (const o of owners || []) ownerMap.set(o.id, o);
        }
        for (const cls of classList) {
          const owner = ownerMap.get(cls.owner_user_id);
          if (owner) {
            upsertContact(owner, `Giáo viên lớp ${cls.name}`, cls.name);
          }
        }
      }

      const classIds = classList.map((c) => c.id);
      const classNameById = new Map(classList.map((c) => [c.id, c.name]));
      for (let i = 0; i < classIds.length; i += 75) {
        const chunk = classIds.slice(i, i + 75);
        const clsPh = chunk.map(() => '?').join(',');
        const { results: peers } = await db
          .prepare(
            `SELECT DISTINCT m.class_id, u.id, u.username, u.display_name, u.role, u.disabled, u.club_name, u.admin_scopes
             FROM teacher_class_members m
             INNER JOIN users u ON u.id = m.user_id AND u.disabled = 0
             WHERE m.class_id IN (${clsPh}) AND m.status = 'active' AND m.user_id IS NOT NULL AND m.user_id <> ?`
          )
          .bind(...chunk, actor.id)
          .all<MinimalUserRow & { class_id: string }>();

        for (const peer of peers || []) {
          const clsName = classNameById.get(peer.class_id) || '';
          upsertContact(peer, `Bạn cùng lớp ${clsName}`, clsName);
        }
      }
    }
  }

  const classRooms = await listEligibleClassRoomsD1(db, actor);
  return {
    contacts: Array.from(contactMap.values()),
    blockedUsers,
    classRooms,
  };
}

async function hydrateConversationForActorD1(
  db: D1Database,
  conv: ChatConversationRow,
  actorPart: ChatParticipantRow,
  actorId: string,
  actorRole: SharedUserRole
): Promise<ChatConversationDTO> {
  const { results: parts } = await db
    .prepare(
      `SELECT p.*, u.username, u.display_name, u.role, u.disabled, u.club_name
       FROM chat_participants p
       LEFT JOIN users u ON u.id = p.user_id
       WHERE p.conversation_id = ? AND p.left_at IS NULL`
    )
    .bind(conv.id)
    .all<
      ChatParticipantRow & {
        username?: string;
        display_name?: string;
        role?: string;
        disabled?: number;
        club_name?: string | null;
      }
    >();

  const peerPart =
    conv.kind === 'class_group'
      ? null
      : (parts || []).find((p) => p.user_id !== actorId) || null;
  let peer: ChatPeerSummary | null = null;
  let isBlockedByMe = false;
  let isBlockingMe = false;
  let peerDisabled = false;
  let canSend = true;
  let cannotSendReason: string | null = null;

  if (conv.kind === 'class_group') {
    const allowed = await hasClassGroupReadAccessD1(db, conv, actorId, actorRole);
    canSend = allowed;
    cannotSendReason = allowed ? null : 'Bạn không còn là thành viên hoạt động của lớp học này.';
  } else if (peerPart) {
    const peerRole = toRole(peerPart.role);
    peerDisabled = Number(peerPart.disabled || 0) === 1;
    const blockStatus = await getBlockPairStatusD1(db, actorId, peerPart.user_id);
    isBlockedByMe = blockStatus.isBlockedByMe;
    isBlockingMe = blockStatus.isBlockingMe;
    let relationLabel =
      conv.kind === 'support'
        ? peerRole === 'admin'
          ? 'Hỗ trợ WordNest'
          : 'Hỗ trợ tài khoản'
        : formatRoleBadgeLabel(peerRole);

    if (isBlockedByMe) {
      canSend = false;
      cannotSendReason = 'Bạn đang chặn tài khoản này. Bấm "Bỏ chặn" ở góc trên để nhắn lại.';
    } else if (isBlockingMe) {
      canSend = false;
      cannotSendReason = 'Hiện không thể gửi tin nhắn vào cuộc trò chuyện này.';
    } else {
      const elig = await checkDirectSendEligibilityD1(
        db,
        conv,
        actorId,
        actorRole,
        peerPart.user_id,
        peerRole,
        peerDisabled
      );
      canSend = elig.allowed;
      cannotSendReason = elig.reason;
      if (elig.relationLabel) relationLabel = elig.relationLabel;
    }

    // Never leak `isBlockingMe: true` in external JSON so blocked users cannot probe block state
    peer = {
      id: peerPart.user_id,
      username: String(peerPart.username || 'user'),
      displayName: String(peerPart.display_name || peerPart.username || 'Thành viên WordNest'),
      role: peerRole,
      clubName: peerPart.club_name || null,
      relationLabel,
      isBlockedByMe,
      isBlockingMe: false,
    };
  } else if (conv.kind === 'direct' || conv.kind === 'support') {
    canSend = false;
    cannotSendReason = 'Tài khoản người nhận hiện không còn hoạt động.';
  }

  // Count unread messages sent by others strictly after actor's last_read_at
  const unreadRow = actorPart.last_read_at
    ? await db
        .prepare(
          `SELECT COUNT(*) AS cnt
           FROM chat_messages
           WHERE conversation_id = ? AND sender_id <> ? AND created_at > ?`
        )
        .bind(conv.id, actorId, actorPart.last_read_at)
        .first<{ cnt?: number }>()
    : await db
        .prepare(
          `SELECT COUNT(*) AS cnt
           FROM chat_messages
           WHERE conversation_id = ? AND sender_id <> ?`
        )
        .bind(conv.id, actorId)
        .first<{ cnt?: number }>();

  let lastSenderDisplayName = '';
  if (conv.last_message_sender_id) {
    const matched = (parts || []).find((p) => p.user_id === conv.last_message_sender_id);
    lastSenderDisplayName = String(matched?.display_name || matched?.username || 'Thành viên');
  }

  const title =
    conv.kind === 'class_group' && conv.title
      ? conv.title
      : peer?.displayName || conv.title || 'Cuộc trò chuyện';

  return {
    id: conv.id,
    kind: conv.kind,
    title,
    classId: conv.class_id || null,
    peer,
    lastMessage:
      conv.last_message_id && conv.last_message_at
        ? {
            id: conv.last_message_id,
            senderId: conv.last_message_sender_id || '',
            senderDisplayName: lastSenderDisplayName,
            body: conv.last_message_preview || '',
            createdAt: conv.last_message_at,
          }
        : null,
    unreadCount: Number(unreadRow?.cnt || 0),
    lastReadAt: actorPart.last_read_at || null,
    peerLastReadAt: peerPart?.last_read_at || null,
    isBlockedByMe,
    isBlockingMe: false,
    canSend,
    cannotSendReason,
    updatedAt: conv.updated_at,
    createdAt: conv.created_at,
  };
}

async function countIncomingPendingFriendRequestsD1(
  db: D1Database,
  actorId: string
): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM chat_friend_requests r
       INNER JOIN users u ON u.id = r.requester_id AND u.disabled = 0
       WHERE r.addressee_id = ?
         AND r.status = 'pending'
         AND NOT EXISTS (
           SELECT 1 FROM chat_user_blocks b
           WHERE (b.blocker_id = ? AND b.blocked_id = r.requester_id)
              OR (b.blocker_id = r.requester_id AND b.blocked_id = ?)
         )`
    )
    .bind(actorId, actorId, actorId)
    .first<{ cnt?: number }>();
  return Number(row?.cnt || 0);
}

async function listConversationsD1(
  db: D1Database,
  actor: MinimalUserRow,
  summaryOnly = false
): Promise<{
  conversations: ChatConversationDTO[];
  totalUnread: number;
  pendingFriendRequests: number;
}> {
  const actorId = actor.id;
  const actorRole = toRole(actor.role);
  const [{ results: rawRows }, pendingFriendRequests] = await Promise.all([
    db
      .prepare(
        `SELECT c.*, p.member_role AS p_member_role, p.last_read_message_id AS p_last_read_message_id,
                p.last_read_at AS p_last_read_at, p.joined_at AS p_joined_at, p.left_at AS p_left_at
         FROM chat_participants p
         INNER JOIN chat_conversations c ON c.id = p.conversation_id
         WHERE p.user_id = ? AND p.left_at IS NULL
         ORDER BY COALESCE(c.last_message_at, c.updated_at) DESC
         LIMIT ?`
      )
      .bind(actorId, CHAT_LIMITS.MAX_CONVERSATIONS_LIST)
      .all<
        ChatConversationRow & {
          p_member_role: 'member' | 'teacher' | 'admin';
          p_last_read_message_id: string | null;
          p_last_read_at: string | null;
          p_joined_at: string;
          p_left_at: string | null;
        }
      >(),
    countIncomingPendingFriendRequestsD1(db, actorId),
  ]);

  const rows = rawRows || [];
  if (rows.length === 0) {
    return { conversations: [], totalUnread: 0, pendingFriendRequests };
  }

  const actorHasClassOps = hasAdminClassOpsD1(actor);
  const needsActorClasses =
    rows.some((r) => r.kind === 'class_group' && !actorHasClassOps) ||
    (!summaryOnly && rows.some((r) => r.kind === 'direct'));

  const actorClassesMap = new Map<string, { id: string; name: string; owner_user_id: string }>();
  if (needsActorClasses) {
    // ARCH-013: Indexed UNION avoids full-table SCAN of teacher_classes caused by LEFT JOIN ... WHERE OR
    const { results: actorClassRows } = await db
      .prepare(
        `SELECT id, name, owner_user_id
         FROM teacher_classes
         WHERE owner_user_id = ?
         UNION
         SELECT c.id, c.name, c.owner_user_id
         FROM teacher_class_members m
         INNER JOIN teacher_classes c ON c.id = m.class_id
         WHERE m.user_id = ? AND m.status = 'active'`
      )
      .bind(actorId, actorId)
      .all<{ id: string; name: string; owner_user_id: string }>();
    for (const c of actorClassRows || []) {
      actorClassesMap.set(String(c.id), {
        id: String(c.id),
        name: String(c.name),
        owner_user_id: String(c.owner_user_id),
      });
    }
  }

  const validRows = rows.filter((r) => {
    if (r.kind !== 'class_group') return true;
    if (!r.class_id) return false;
    return actorHasClassOps || actorClassesMap.has(String(r.class_id));
  });

  if (validRows.length === 0) {
    return { conversations: [], totalUnread: 0, pendingFriendRequests };
  }

  const validIds = validRows.map((r) => r.id);
  const convPlaceholders = validIds.map(() => '?').join(', ');

  if (summaryOnly) {
    const cntRow = await db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM chat_messages m
         INNER JOIN chat_participants p
           ON p.conversation_id = m.conversation_id AND p.user_id = ? AND p.left_at IS NULL
         WHERE m.sender_id <> ?
           AND m.conversation_id IN (${convPlaceholders})
           AND (
             p.last_read_at IS NULL
             OR m.created_at > p.last_read_at
             OR (m.created_at = p.last_read_at AND (p.last_read_message_id IS NULL OR m.id > p.last_read_message_id))
           )`
      )
      .bind(actorId, actorId, ...validIds)
      .first<{ cnt?: number }>();
    return {
      conversations: [],
      totalUnread: Number(cntRow?.cnt || 0),
      pendingFriendRequests,
    };
  }

  // Batched hydration (constant O(1) D1 queries instead of O(4N..6N) N+1 storm)
  type ParticipantWithUserRow = ChatParticipantRow & {
    username?: string;
    display_name?: string;
    role?: string;
    disabled?: number;
    club_name?: string | null;
  };

  const [participantsRes, blocksRes, friendsRes, unreadRes] = await Promise.all([
    db
      .prepare(
        `SELECT p.*, u.username, u.display_name, u.role, u.disabled, u.club_name
         FROM chat_participants p
         LEFT JOIN users u ON u.id = p.user_id
         WHERE p.conversation_id IN (${convPlaceholders}) AND p.left_at IS NULL`
      )
      .bind(...validIds)
      .all<ParticipantWithUserRow>(),
    db
      .prepare('SELECT blocker_id, blocked_id FROM chat_user_blocks WHERE blocker_id = ? OR blocked_id = ?')
      .bind(actorId, actorId)
      .all<{ blocker_id: string; blocked_id: string }>(),
    db
      .prepare('SELECT user_low_id, user_high_id FROM chat_friendships WHERE user_low_id = ? OR user_high_id = ?')
      .bind(actorId, actorId)
      .all<{ user_low_id: string; user_high_id: string }>(),
    db
      .prepare(
        `SELECT m.conversation_id, COUNT(*) AS cnt
         FROM chat_messages m
         INNER JOIN chat_participants p
           ON p.conversation_id = m.conversation_id AND p.user_id = ? AND p.left_at IS NULL
         WHERE m.sender_id <> ?
           AND m.conversation_id IN (${convPlaceholders})
           AND (
             p.last_read_at IS NULL
             OR m.created_at > p.last_read_at
             OR (m.created_at = p.last_read_at AND (p.last_read_message_id IS NULL OR m.id > p.last_read_message_id))
           )
         GROUP BY m.conversation_id`
      )
      .bind(actorId, actorId, ...validIds)
      .all<{ conversation_id: string; cnt?: number }>(),
  ]);

  const partsByConv = new Map<string, ParticipantWithUserRow[]>();
  for (const p of participantsRes.results || []) {
    const cid = String(p.conversation_id);
    const list = partsByConv.get(cid) || [];
    list.push(p);
    partsByConv.set(cid, list);
  }

  const blockedByMeSet = new Set<string>();
  const blockingMeSet = new Set<string>();
  for (const b of blocksRes.results || []) {
    if (String(b.blocker_id) === actorId) blockedByMeSet.add(String(b.blocked_id));
    if (String(b.blocked_id) === actorId) blockingMeSet.add(String(b.blocker_id));
  }

  const friendIds = new Set<string>();
  for (const f of friendsRes.results || []) {
    const other = String(f.user_low_id) === actorId ? String(f.user_high_id) : String(f.user_low_id);
    friendIds.add(other);
  }

  const unreadByConv = new Map<string, number>();
  for (const u of unreadRes.results || []) {
    unreadByConv.set(String(u.conversation_id), Number(u.cnt || 0));
  }

  // Batch shared-class lookup for non-friend, non-admin direct peers (at most 1 extra query)
  const peerIdsNeedingClassCheck = new Set<string>();
  for (const r of validRows) {
    if (r.kind !== 'direct') continue;
    const parts = partsByConv.get(r.id) || [];
    const peerPart = parts.find((p) => p.user_id !== actorId);
    if (!peerPart) continue;
    const peerRole = toRole(peerPart.role);
    if (actorRole === 'admin' || peerRole === 'admin') continue;
    if (friendIds.has(peerPart.user_id)) continue;
    peerIdsNeedingClassCheck.add(peerPart.user_id);
  }

  const peerClassesByUser = new Map<string, Set<string>>();
  if (peerIdsNeedingClassCheck.size > 0 && actorClassesMap.size > 0) {
    // Perf/Reliability (PERF-001): Chunk classIds & peerIds so total D1 bound params stay <= 80 (D1 hard cap is 100)
    const classIds = Array.from(actorClassesMap.keys());
    const peerIds = Array.from(peerIdsNeedingClassCheck);
    for (let ci = 0; ci < classIds.length; ci += 40) {
      const classChunk = classIds.slice(ci, ci + 40);
      const classPh = classChunk.map(() => '?').join(', ');
      for (let pi = 0; pi < peerIds.length; pi += 40) {
        const peerChunk = peerIds.slice(pi, pi + 40);
        const peerPh = peerChunk.map(() => '?').join(', ');
        const { results: memberRows } = await db
          .prepare(
            `SELECT class_id, user_id FROM teacher_class_members
             WHERE status = 'active' AND class_id IN (${classPh}) AND user_id IN (${peerPh})`
          )
          .bind(...classChunk, ...peerChunk)
          .all<{ class_id: string; user_id: string }>();
        for (const m of memberRows || []) {
          const uid = String(m.user_id);
          const set = peerClassesByUser.get(uid) || new Set<string>();
          set.add(String(m.class_id));
          peerClassesByUser.set(uid, set);
        }
      }
    }
    // Also mark class owners
    for (const cls of actorClassesMap.values()) {
      if (peerIdsNeedingClassCheck.has(cls.owner_user_id)) {
        const set = peerClassesByUser.get(cls.owner_user_id) || new Set<string>();
        set.add(cls.id);
        peerClassesByUser.set(cls.owner_user_id, set);
      }
    }
  }

  const conversations: ChatConversationDTO[] = [];
  let totalUnread = 0;

  for (const conv of validRows) {
    const parts = partsByConv.get(conv.id) || [];
    const peerPart =
      conv.kind === 'class_group' ? null : parts.find((p) => p.user_id !== actorId) || null;
    let peer: ChatPeerSummary | null = null;
    let isBlockedByMe = false;
    let isBlockingMe = false;
    let canSend = true;
    let cannotSendReason: string | null = null;

    if (conv.kind === 'class_group') {
      canSend = true;
      cannotSendReason = null;
    } else if (peerPart) {
      const peerRole = toRole(peerPart.role);
      const peerDisabled = Number(peerPart.disabled || 0) === 1;
      isBlockedByMe = blockedByMeSet.has(peerPart.user_id);
      isBlockingMe = blockingMeSet.has(peerPart.user_id);
      let relationLabel =
        conv.kind === 'support'
          ? peerRole === 'admin'
            ? 'Hỗ trợ WordNest'
            : 'Hỗ trợ tài khoản'
          : formatRoleBadgeLabel(peerRole);

      if (isBlockedByMe) {
        canSend = false;
        cannotSendReason = 'Bạn đang chặn tài khoản này. Bấm "Bỏ chặn" ở góc trên để nhắn lại.';
      } else if (isBlockingMe) {
        canSend = false;
        cannotSendReason = 'Hiện không thể gửi tin nhắn vào cuộc trò chuyện này.';
      } else if (peerDisabled) {
        canSend = false;
        cannotSendReason = 'Tài khoản người nhận hiện không còn hoạt động.';
      } else {
        const hasActiveAdmin = actorRole === 'admin' || peerRole === 'admin';
        if (conv.kind === 'support') {
          if (!hasActiveAdmin) {
            canSend = false;
            cannotSendReason = SAFE_DIRECT_PEER_REASON_SUPPORT_ENDED;
          } else {
            relationLabel = peerRole === 'admin' ? 'Hỗ trợ WordNest' : 'Hỗ trợ tài khoản';
          }
        } else if (conv.kind === 'direct') {
          if (hasActiveAdmin) {
            relationLabel = 'Hỗ trợ WordNest';
          } else if (friendIds.has(peerPart.user_id)) {
            relationLabel = 'Bạn bè trên WordNest';
          } else {
            const sharedClassIds = peerClassesByUser.get(peerPart.user_id);
            const matchedClasses = sharedClassIds
              ? Array.from(sharedClassIds)
                  .map((cid) => actorClassesMap.get(cid))
                  .filter((c): c is { id: string; name: string; owner_user_id: string } => Boolean(c))
              : [];
            if (matchedClasses.length === 0) {
              canSend = false;
              cannotSendReason = SAFE_DIRECT_PEER_REASON_CLASS_ENDED;
              relationLabel = 'Đã ngừng kết nối';
            } else {
              const targetOwns = matchedClasses.some((c) => c.owner_user_id === peerPart.user_id);
              const actorOwns = matchedClasses.some((c) => c.owner_user_id === actorId);
              relationLabel = targetOwns
                ? `Giáo viên lớp ${matchedClasses[0].name}`
                : actorOwns
                  ? `Học viên lớp ${matchedClasses[0].name}`
                  : `Bạn cùng lớp ${matchedClasses[0].name}`;
            }
          }
        }
      }

      // Never leak `isBlockingMe: true` in external JSON so blocked users cannot probe block state
      peer = {
        id: peerPart.user_id,
        username: String(peerPart.username || 'user'),
        displayName: String(peerPart.display_name || peerPart.username || 'Thành viên WordNest'),
        role: peerRole,
        clubName: peerPart.club_name || null,
        relationLabel,
        isBlockedByMe,
        isBlockingMe: false,
      };
    } else if (conv.kind === 'direct' || conv.kind === 'support') {
      canSend = false;
      cannotSendReason = 'Tài khoản người nhận hiện không còn hoạt động.';
    }

    let lastSenderDisplayName = '';
    if (conv.last_message_sender_id) {
      const matched = parts.find((p) => p.user_id === conv.last_message_sender_id);
      lastSenderDisplayName = String(matched?.display_name || matched?.username || 'Thành viên');
    }

    const title =
      conv.kind === 'class_group' && conv.title
        ? conv.title
        : peer?.displayName || conv.title || 'Cuộc trò chuyện';
    const unreadCount = unreadByConv.get(conv.id) || 0;
    totalUnread += unreadCount;

    conversations.push({
      id: conv.id,
      kind: conv.kind,
      title,
      classId: conv.class_id || null,
      peer,
      lastMessage:
        conv.last_message_id && conv.last_message_at
          ? {
              id: conv.last_message_id,
              senderId: conv.last_message_sender_id || '',
              senderDisplayName: lastSenderDisplayName,
              body: conv.last_message_preview || '',
              createdAt: conv.last_message_at,
            }
          : null,
      unreadCount,
      lastReadAt: conv.p_last_read_at || null,
      peerLastReadAt: peerPart?.last_read_at || null,
      isBlockedByMe,
      isBlockingMe: false,
      canSend,
      cannotSendReason,
      updatedAt: conv.updated_at,
      createdAt: conv.created_at,
    });
  }

  return { conversations, totalUnread, pendingFriendRequests };
}

async function openOrCreateClassGroupConversationD1(
  db: D1Database,
  actor: MinimalUserRow,
  rawClassId: string
): Promise<
  | { ok: true; conversation: ChatConversationDTO; created: boolean }
  | { ok: false; status: number; error: string }
> {
  const classId = String(rawClassId || '').trim();
  if (!classId) {
    return { ok: false, status: 400, error: 'Thiếu mã lớp học để mở phòng chat nhóm.' };
  }
  const actorRole = toRole(actor.role);
  const clsRow = await db
    .prepare('SELECT id, name, owner_user_id FROM teacher_classes WHERE id = ? LIMIT 1')
    .bind(classId)
    .first<{ id: string; name: string; owner_user_id: string }>();
  if (!clsRow) {
    return { ok: false, status: 404, error: 'Không tìm thấy lớp học này.' };
  }

  const isOwner = clsRow.owner_user_id === actor.id;
  let isAuthorized = hasAdminClassOpsD1(actor) || isOwner;
  if (!isAuthorized) {
    const mem = await db
      .prepare(
        `SELECT 1 AS ok FROM teacher_class_members
         WHERE class_id = ? AND status = 'active' AND user_id = ? LIMIT 1`
      )
      .bind(classId, actor.id)
      .first<{ ok?: number }>();
    isAuthorized = Boolean(mem?.ok);
  }
  if (!isAuthorized) {
    return {
      ok: false,
      status: 403,
      error: 'Bạn cần xác nhận tham gia lớp học trước khi vào phòng chat nhóm của lớp.',
    };
  }

  const directKey = `class_group:${classId}`;
  const roomTitle = `Lớp ${clsRow.name}`.slice(0, 100);
  const now = new Date().toISOString();

  const existing = await db
    .prepare('SELECT * FROM chat_conversations WHERE direct_key = ? LIMIT 1')
    .bind(directKey)
    .first<ChatConversationRow>();

  if (existing) {
    await db
      .prepare(
        `INSERT INTO chat_participants (conversation_id, user_id, member_role, last_read_at, joined_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(conversation_id, user_id) DO UPDATE SET left_at = NULL`
      )
      .bind(existing.id, actor.id, toMemberRole(actorRole), now, now)
      .run();

    const actorPart = await db
      .prepare(
        'SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
      )
      .bind(existing.id, actor.id)
      .first<ChatParticipantRow>();
    if (!actorPart) {
      return { ok: false, status: 500, error: 'Không thể đồng bộ thành viên phòng chat lớp.' };
    }
    const dto = await hydrateConversationForActorD1(db, existing, actorPart, actor.id, actorRole);
    return { ok: true, conversation: dto, created: false };
  }

  const convId = `conv_${randomHexWeb(8)}`;
  const { results: activeMembers } = await db
    .prepare(
      `SELECT DISTINCT m.user_id, u.role
       FROM teacher_class_members m
       INNER JOIN users u ON u.id = m.user_id AND u.disabled = 0
       WHERE m.class_id = ? AND m.status = 'active' AND m.user_id IS NOT NULL`
    )
    .bind(classId)
    .all<{ user_id: string; role?: string }>();

  const participantMap = new Map<string, 'member' | 'teacher' | 'admin'>();
  participantMap.set(actor.id, toMemberRole(actorRole));
  if (clsRow.owner_user_id) {
    const ownerUser = await getUserByIdD1(db, clsRow.owner_user_id);
    if (ownerUser && Number(ownerUser.disabled) === 0) {
      participantMap.set(ownerUser.id, toMemberRole(toRole(ownerUser.role)));
    }
  }
  for (const m of activeMembers || []) {
    if (m.user_id && !participantMap.has(m.user_id)) {
      participantMap.set(m.user_id, toMemberRole(toRole(m.role)));
    }
  }

  try {
    const stmts: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO chat_conversations (id, kind, direct_key, class_id, title, created_by, created_at, updated_at)
           VALUES (?, 'class_group', ?, ?, ?, ?, ?, ?)`
        )
        .bind(convId, directKey, classId, roomTitle, actor.id, now, now),
    ];
    for (const [uid, mRole] of participantMap.entries()) {
      stmts.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO chat_participants (conversation_id, user_id, member_role, last_read_at, joined_at)
             VALUES (?, ?, ?, ?, ?)`
          )
          .bind(convId, uid, mRole, uid === actor.id ? now : null, now)
      );
    }
    await db.batch(stmts);
  } catch {
    const raced = await db
      .prepare('SELECT * FROM chat_conversations WHERE direct_key = ? LIMIT 1')
      .bind(directKey)
      .first<ChatConversationRow>();
    if (!raced) {
      return { ok: false, status: 500, error: 'Không thể tạo phòng chat lớp học. Vui lòng thử lại.' };
    }
    await db
      .prepare(
        `INSERT INTO chat_participants (conversation_id, user_id, member_role, last_read_at, joined_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(conversation_id, user_id) DO UPDATE SET left_at = NULL`
      )
      .bind(raced.id, actor.id, toMemberRole(actorRole), now, now)
      .run();
    const actorPart = await db
      .prepare(
        'SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
      )
      .bind(raced.id, actor.id)
      .first<ChatParticipantRow>();
    if (!actorPart) {
      return { ok: false, status: 500, error: 'Không thể mở phòng chat lớp học.' };
    }
    const dto = await hydrateConversationForActorD1(db, raced, actorPart, actor.id, actorRole);
    return { ok: true, conversation: dto, created: false };
  }

  const createdRow = await db
    .prepare('SELECT * FROM chat_conversations WHERE id = ?')
    .bind(convId)
    .first<ChatConversationRow>();
  const actorPart = await db
    .prepare('SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ?')
    .bind(convId, actor.id)
    .first<ChatParticipantRow>();
  if (!createdRow || !actorPart) {
    return { ok: false, status: 500, error: 'Không thể tải phòng chat lớp vừa tạo.' };
  }
  const dto = await hydrateConversationForActorD1(db, createdRow, actorPart, actor.id, actorRole);
  return { ok: true, conversation: dto, created: true };
}

async function openOrCreateDirectConversationD1(
  db: D1Database,
  actor: MinimalUserRow,
  params: { targetUserId?: string; support?: boolean }
): Promise<{ ok: true; conversation: ChatConversationDTO; created: boolean } | { ok: false; status: number; error: string }> {
  const actorRole = toRole(actor.role);
  let target: MinimalUserRow | null = null;

  if (params.support) {
    target = await findPrimarySupportAdminD1(db, actor.id);
    if (!target) {
      return {
        ok: false,
        status: 404,
        error: 'Hiện chưa có tài khoản Quản trị viên hoạt động để tiếp nhận hỗ trợ.',
      };
    }
  } else {
    const targetId = String(params.targetUserId || '').trim();
    if (!targetId) {
      return { ok: false, status: 400, error: 'Thiếu thông tin người nhận.' };
    }
    if (targetId === actor.id) {
      return { ok: false, status: 400, error: 'Bạn không thể tự tạo cuộc trò chuyện với chính mình.' };
    }
    target = await getUserByIdD1(db, targetId);
    if (!target || Number(target.disabled) === 1) {
      return { ok: false, status: 404, error: 'Không tìm thấy tài khoản người nhận đang hoạt động.' };
    }
  }

  const targetRole = toRole(target.role);
  const isSupport = hasAdminSupportChatD1(actor) || hasAdminSupportChatD1(target);
  const kind: 'direct' | 'support' = isSupport ? 'support' : 'direct';

  // Server-side relationship authorization (friends OR shared active class OR admin support)
  if (!isSupport) {
    const [isFriend, rel] = await Promise.all([
      areFriendsD1(db, actor.id, target.id),
      getSharedClassRelationD1(db, actor.id, target.id),
    ]);
    if (!isFriend && !rel.allowed) {
      return {
        ok: false,
        status: 403,
        error:
          'Bạn chỉ có thể nhắn riêng sau khi hai bên đã kết bạn, học cùng lớp/CLB hoặc nhắn Hỗ trợ Admin.',
      };
    }
  }

  // Enforce mutual block rules before opening/creating
  const blocks = await getBlockPairStatusD1(db, actor.id, target.id);
  const directKey = buildDirectConversationKey(kind, actor.id, target.id);

  // Check if conversation already exists
  const existing = await db
    .prepare('SELECT * FROM chat_conversations WHERE direct_key = ?')
    .bind(directKey)
    .first<ChatConversationRow>();

  if (existing) {
    const actorPart = await db
      .prepare(
        'SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
      )
      .bind(existing.id, actor.id)
      .first<ChatParticipantRow>();
    if (!actorPart) {
      return { ok: false, status: 403, error: 'Bạn không phải thành viên của cuộc trò chuyện này.' };
    }
    const dto = await hydrateConversationForActorD1(db, existing, actorPart, actor.id, actorRole);
    return { ok: true, conversation: dto, created: false };
  }

  if (blocks.isBlockedByMe) {
    return {
      ok: false,
      status: 403,
      error: 'Bạn đang chặn người dùng này. Hãy bỏ chặn nếu muốn nhắn tin lại.',
    };
  }
  if (blocks.isBlockingMe) {
    return {
      ok: false,
      status: 403,
      error: 'Không thể tạo cuộc trò chuyện với người dùng này vào lúc này.',
    };
  }

  const rlKey = `chat_create:${actor.id}`;
  const rl = await checkRateLimitPersistent(db, rlKey, MAX_CHAT_CREATE_PER_10M);
  if (!rl.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Bạn tạo cuộc trò chuyện quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec || 30} giây.`,
    };
  }
  await recordRateFailurePersistent(db, rlKey, 10 * 60_000);

  const now = new Date().toISOString();
  const convId = `conv_${randomHexWeb(8)}`;

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO chat_conversations (
             id, kind, direct_key, class_id, title, created_by,
             last_message_id, last_message_preview, last_message_sender_id, last_message_at,
             created_at, updated_at
           ) VALUES (?, ?, ?, NULL, '', ?, NULL, '', NULL, NULL, ?, ?)`
        )
        .bind(convId, kind, directKey, actor.id, now, now),
      db
        .prepare(
          `INSERT INTO chat_participants (
             conversation_id, user_id, member_role, last_read_message_id, last_read_at, joined_at, left_at
           ) VALUES (?, ?, ?, NULL, ?, ?, NULL)`
        )
        .bind(convId, actor.id, toMemberRole(actorRole), now, now),
      db
        .prepare(
          `INSERT INTO chat_participants (
             conversation_id, user_id, member_role, last_read_message_id, last_read_at, joined_at, left_at
           ) VALUES (?, ?, ?, NULL, NULL, ?, NULL)`
        )
        .bind(convId, target.id, toMemberRole(targetRole), now),
    ]);
  } catch {
    // Handle concurrent creation race cleanly via direct_key UNIQUE index
    const raced = await db
      .prepare('SELECT * FROM chat_conversations WHERE direct_key = ?')
      .bind(directKey)
      .first<ChatConversationRow>();
    if (!raced) {
      return { ok: false, status: 500, error: 'Không thể tạo cuộc trò chuyện. Vui lòng thử lại.' };
    }
    const actorPart = await db
      .prepare(
        'SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
      )
      .bind(raced.id, actor.id)
      .first<ChatParticipantRow>();
    if (!actorPart) {
      return { ok: false, status: 403, error: 'Không có quyền truy cập cuộc trò chuyện này.' };
    }
    const dto = await hydrateConversationForActorD1(db, raced, actorPart, actor.id, actorRole);
    return { ok: true, conversation: dto, created: false };
  }

  const createdRow = await db
    .prepare('SELECT * FROM chat_conversations WHERE id = ?')
    .bind(convId)
    .first<ChatConversationRow>();
  const actorPart = await db
    .prepare('SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ?')
    .bind(convId, actor.id)
    .first<ChatParticipantRow>();

  if (!createdRow || !actorPart) {
    return { ok: false, status: 500, error: 'Không thể tải cuộc trò chuyện vừa tạo.' };
  }

  const dto = await hydrateConversationForActorD1(db, createdRow, actorPart, actor.id, actorRole);
  return { ok: true, conversation: dto, created: true };
}

async function listMessagesD1(
  db: D1Database,
  actor: MinimalUserRow,
  conversationId: string,
  params: { afterCreatedAt?: string; afterId?: string; beforeCreatedAt?: string; limit?: number }
): Promise<
  | { ok: true; messages: ChatMessageDTO[]; conversation: ChatConversationDTO; hasMoreOlder: boolean }
  | { ok: false; status: number; error: string }
> {
  const actorId = actor.id;
  const actorRole = toRole(actor.role);
  const actorPart = await db
    .prepare(
      'SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
    )
    .bind(conversationId, actorId)
    .first<ChatParticipantRow>();
  if (!actorPart) {
    return { ok: false, status: 403, error: 'Bạn không có quyền xem cuộc trò chuyện này.' };
  }

  const conv = await db
    .prepare('SELECT * FROM chat_conversations WHERE id = ?')
    .bind(conversationId)
    .first<ChatConversationRow>();
  if (!conv) {
    return { ok: false, status: 404, error: 'Không tìm thấy cuộc trò chuyện.' };
  }
  if (conv.kind === 'class_group' && !(await hasClassGroupReadAccessD1(db, conv, actorId, actorRole))) {
    return { ok: false, status: 403, error: 'Bạn không còn là thành viên hoạt động của lớp học này.' };
  }

  const limit = Math.max(
    1,
    Math.min(CHAT_LIMITS.MAX_MESSAGES_PAGE, Number(params.limit || CHAT_LIMITS.DEFAULT_MESSAGES_PAGE))
  );

  let rows: ChatMessageRow[] = [];
  let hasMoreOlder = false;

  if (params.afterCreatedAt) {
    const afterId = params.afterId || '';
    const res = await db
      .prepare(
        `SELECT m.*, u.display_name AS sender_display_name, u.role AS sender_role
         FROM chat_messages m
         LEFT JOIN users u ON u.id = m.sender_id
         WHERE m.conversation_id = ?
           AND (m.created_at > ? OR (m.created_at = ? AND m.id > ?))
         ORDER BY m.created_at ASC, m.id ASC
         LIMIT ?`
      )
      .bind(conversationId, params.afterCreatedAt, params.afterCreatedAt, afterId, limit)
      .all<ChatMessageRow>();
    rows = res.results || [];
  } else if (params.beforeCreatedAt) {
    const res = await db
      .prepare(
        `SELECT m.*, u.display_name AS sender_display_name, u.role AS sender_role
         FROM chat_messages m
         LEFT JOIN users u ON u.id = m.sender_id
         WHERE m.conversation_id = ? AND m.created_at < ?
         ORDER BY m.created_at DESC, m.id DESC
         LIMIT ?`
      )
      .bind(conversationId, params.beforeCreatedAt, limit + 1)
      .all<ChatMessageRow>();
    const rawRows = res.results || [];
    hasMoreOlder = rawRows.length > limit;
    rows = rawRows.slice(0, limit).reverse();
  } else {
    const res = await db
      .prepare(
        `SELECT m.*, u.display_name AS sender_display_name, u.role AS sender_role
         FROM chat_messages m
         LEFT JOIN users u ON u.id = m.sender_id
         WHERE m.conversation_id = ?
         ORDER BY m.created_at DESC, m.id DESC
         LIMIT ?`
      )
      .bind(conversationId, limit + 1)
      .all<ChatMessageRow>();
    const rawRows = res.results || [];
    hasMoreOlder = rawRows.length > limit;
    rows = rawRows.slice(0, limit).reverse();
  }

  const conversation = await hydrateConversationForActorD1(db, conv, actorPart, actorId, actorRole);
  return {
    ok: true,
    messages: rows.map(mapMessageRow),
    conversation,
    hasMoreOlder,
  };
}

async function sendMessageD1(
  db: D1Database,
  actor: MinimalUserRow,
  conversationId: string,
  payload: Record<string, unknown>
): Promise<
  | { ok: true; message: ChatMessageDTO; deduplicated: boolean }
  | { ok: false; status: number; error: string; retryAfterSec?: number }
> {
  // 1. Verify active membership strictly from DB
  const actorPart = await db
    .prepare(
      'SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
    )
    .bind(conversationId, actor.id)
    .first<ChatParticipantRow>();
  if (!actorPart) {
    return { ok: false, status: 403, error: 'Bạn không có quyền gửi tin vào cuộc trò chuyện này.' };
  }

  const conv = await db
    .prepare('SELECT * FROM chat_conversations WHERE id = ?')
    .bind(conversationId)
    .first<ChatConversationRow>();
  if (!conv) {
    return { ok: false, status: 404, error: 'Không tìm thấy cuộc trò chuyện.' };
  }

  // 2. Validate message body & optional structured learning reference
  const bodyCheck = sanitizeChatMessageBody(payload.body);
  if (!bodyCheck.ok) {
    return { ok: false, status: 400, error: bodyCheck.error };
  }
  const clientMsgId = sanitizeClientMessageId(payload.clientMessageId);
  const contentRef = payload.contentRef ? sanitizeChatContentRef(payload.contentRef) : null;
  if (payload.contentRef !== undefined && payload.contentRef !== null && !contentRef) {
    return { ok: false, status: 400, error: 'Đính kèm nội dung học không hợp lệ.' };
  }

  // 3. Idempotency check BEFORE rate-limit bump so safe retries never get double-charged
  if (clientMsgId) {
    const existing = await db
      .prepare(
        `SELECT m.*, u.display_name AS sender_display_name, u.role AS sender_role
         FROM chat_messages m
         LEFT JOIN users u ON u.id = m.sender_id
         WHERE m.conversation_id = ? AND m.sender_id = ? AND m.client_msg_id = ?`
      )
      .bind(conversationId, actor.id, clientMsgId)
      .first<ChatMessageRow>();
    if (existing) {
      return { ok: true, message: mapMessageRow(existing), deduplicated: true };
    }
  }

  // 4. Re-verify peer status, mutual blocks, and live class/role eligibility on EVERY send
  const actorRole = toRole(actor.role);
  if (conv.kind === 'direct' || conv.kind === 'support') {
    const peerPart = await db
      .prepare(
        `SELECT p.user_id, u.disabled, u.role
         FROM chat_participants p
         LEFT JOIN users u ON u.id = p.user_id
         WHERE p.conversation_id = ? AND p.user_id <> ? AND p.left_at IS NULL
         LIMIT 1`
      )
      .bind(conversationId, actor.id)
      .first<{ user_id: string; disabled?: number; role?: string }>();

    if (!peerPart) {
      return { ok: false, status: 403, error: 'Tài khoản người nhận hiện không còn hoạt động.' };
    }
    const peerDisabled = Number(peerPart.disabled || 0) === 1;
    const peerRole = toRole(peerPart.role);

    const blocks = await getBlockPairStatusD1(db, actor.id, peerPart.user_id);
    if (blocks.isBlockedByMe) {
      return {
        ok: false,
        status: 403,
        error: 'Bạn đã chặn người dùng này. Hãy bỏ chặn để tiếp tục gửi tin.',
      };
    }
    if (blocks.isBlockingMe) {
      return {
        ok: false,
        status: 403,
        error: 'Bạn không thể gửi tin nhắn vào cuộc trò chuyện này vào lúc này.',
      };
    }

    const elig = await checkDirectSendEligibilityD1(
      db,
      conv,
      actor.id,
      actorRole,
      peerPart.user_id,
      peerRole,
      peerDisabled
    );
    if (!elig.allowed) {
      return {
        ok: false,
        status: 403,
        error: elig.reason || 'Bạn không còn quyền gửi tin trong cuộc trò chuyện này.',
      };
    }
  } else if (conv.kind === 'class_group') {
    const allowed = await hasClassGroupReadAccessD1(db, conv, actor.id, actorRole);
    if (!allowed) {
      return {
        ok: false,
        status: 403,
        error: 'Bạn không còn là thành viên hoạt động của lớp học này.',
      };
    }
  }

  // 5. Server-side anti-spam rate limit (persistent across D1 Worker isolates)
  const rlKey = `chat_send:${actor.id}`;
  const rl = await checkRateLimitPersistent(db, rlKey, MAX_CHAT_SEND_PER_MIN);
  if (!rl.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Bạn gửi tin nhắn quá nhanh. Vui lòng đợi ${rl.retryAfterSec || 10} giây.`,
      retryAfterSec: rl.retryAfterSec || 10,
    };
  }
  await recordRateFailurePersistent(db, rlKey, 60_000);

  const now = new Date().toISOString();
  const msgId = `msg_${randomHexWeb(9)}`;
  const preview = buildMessagePreview(bodyCheck.text, contentRef);
  const refMetaJson = contentRef
    ? JSON.stringify({
        ...(contentRef.subtitle ? { subtitle: contentRef.subtitle } : {}),
        ...(contentRef.examId ? { examId: contentRef.examId } : {}),
        ...(contentRef.questionNumber ? { questionNumber: contentRef.questionNumber } : {}),
        ...(contentRef.word ? { word: contentRef.word } : {}),
      })
    : null;

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO chat_messages (
             id, conversation_id, sender_id, body, client_msg_id,
             ref_type, ref_id, ref_title, ref_meta_json, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          msgId,
          conversationId,
          actor.id,
          bodyCheck.text,
          clientMsgId,
          contentRef?.type || null,
          contentRef?.id || null,
          contentRef?.title || null,
          refMetaJson,
          now
        ),
      db
        .prepare(
          `UPDATE chat_conversations
           SET last_message_id = ?, last_message_preview = ?, last_message_sender_id = ?,
               last_message_at = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(msgId, preview, actor.id, now, now, conversationId),
      db
        .prepare(
          `UPDATE chat_participants
           SET last_read_message_id = ?, last_read_at = ?
           WHERE conversation_id = ? AND user_id = ?`
        )
        .bind(msgId, now, conversationId, actor.id),
    ]);
  } catch {
    // Handle concurrent duplicate client_msg_id race cleanly
    if (clientMsgId) {
      const existing = await db
        .prepare(
          `SELECT m.*, u.display_name AS sender_display_name, u.role AS sender_role
           FROM chat_messages m
           LEFT JOIN users u ON u.id = m.sender_id
           WHERE m.conversation_id = ? AND m.sender_id = ? AND m.client_msg_id = ?`
        )
        .bind(conversationId, actor.id, clientMsgId)
        .first<ChatMessageRow>();
      if (existing) {
        return { ok: true, message: mapMessageRow(existing), deduplicated: true };
      }
    }
    return { ok: false, status: 500, error: 'Không thể lưu tin nhắn. Vui lòng thử lại.' };
  }

  return {
    ok: true,
    deduplicated: false,
    message: {
      id: msgId,
      conversationId,
      senderId: actor.id,
      senderDisplayName: actor.display_name,
      senderRole: toRole(actor.role),
      body: bodyCheck.text,
      clientMessageId: clientMsgId,
      contentRef,
      createdAt: now,
    },
  };
}

async function markConversationReadD1(
  db: D1Database,
  actor: MinimalUserRow,
  conversationId: string,
  messageId?: string
): Promise<{ ok: true; lastReadAt: string; lastReadMessageId: string | null } | { ok: false; status: number; error: string }> {
  const actorId = actor.id;
  const actorPart = await db
    .prepare(
      'SELECT * FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
    )
    .bind(conversationId, actorId)
    .first<ChatParticipantRow>();
  if (!actorPart) {
    return { ok: false, status: 403, error: 'Bạn không có quyền cập nhật cuộc trò chuyện này.' };
  }
  const conv = await db
    .prepare('SELECT * FROM chat_conversations WHERE id = ?')
    .bind(conversationId)
    .first<ChatConversationRow>();
  if (!conv) {
    return { ok: false, status: 404, error: 'Không tìm thấy cuộc trò chuyện.' };
  }
  if (conv.kind === 'class_group' && !(await hasClassGroupReadAccessD1(db, conv, actorId, toRole(actor.role)))) {
    return { ok: false, status: 403, error: 'Bạn không còn là thành viên hoạt động của lớp học này.' };
  }

  let targetMsg: { id: string; created_at: string } | null = null;
  if (messageId) {
    targetMsg = await db
      .prepare('SELECT id, created_at FROM chat_messages WHERE id = ? AND conversation_id = ?')
      .bind(messageId, conversationId)
      .first<{ id: string; created_at: string }>();
  }
  if (!targetMsg) {
    targetMsg = await db
      .prepare(
        'SELECT id, created_at FROM chat_messages WHERE conversation_id = ? ORDER BY created_at DESC, id DESC LIMIT 1'
      )
      .bind(conversationId)
      .first<{ id: string; created_at: string }>();
  }

  const nextReadAt = targetMsg?.created_at || new Date().toISOString();
  const nextReadId = targetMsg?.id || actorPart.last_read_message_id || null;

  // Monotonic read cursor (BE-10): never rewind last_read_at backward,
  // but DO advance when timestamps match and nextReadId > last_read_message_id (prevents same-ms unread deadlock)
  const prevReadAt = actorPart.last_read_at || '';
  const prevReadId = actorPart.last_read_message_id || '';
  const isStaleOrSameCursor =
    Boolean(prevReadAt) &&
    (prevReadAt > nextReadAt ||
      (prevReadAt === nextReadAt && (!nextReadId || prevReadId >= nextReadId)));
  if (isStaleOrSameCursor) {
    return {
      ok: true,
      lastReadAt: prevReadAt,
      lastReadMessageId: actorPart.last_read_message_id,
    };
  }

  await db
    .prepare(
      `UPDATE chat_participants
       SET last_read_message_id = ?, last_read_at = ?
       WHERE conversation_id = ? AND user_id = ?`
    )
    .bind(nextReadId, nextReadAt, conversationId, actorId)
    .run();

  return { ok: true, lastReadAt: nextReadAt, lastReadMessageId: nextReadId };
}

async function handleChatAction(
  request: Request,
  subPath: string,
  url: URL,
  db: D1Database,
  actor: MinimalUserRow
): Promise<Response | null> {
  // GET .../contacts
  if (request.method === 'GET' && subPath === '/contacts') {
    const data = await listEligibleContactsD1(db, actor);
    return jsonResponse({ ok: true, ...data });
  }

  // GET .../conversations
  if (request.method === 'GET' && subPath === '/conversations') {
    const summaryOnly = url.searchParams.get('summaryOnly') === '1';
    const data = await listConversationsD1(db, actor, summaryOnly);
    return jsonResponse({ ok: true, ...data });
  }

  // POST .../conversations
  if (request.method === 'POST' && subPath === '/conversations') {
    const parsed = await readBoundedJson(request);
    if (!parsed.ok) return parsed.response;
    const isClassGroup =
      parsed.data.kind === 'class_group' ||
      (typeof parsed.data.classId === 'string' && parsed.data.classId.trim().length > 0);
    const res = isClassGroup
      ? await openOrCreateClassGroupConversationD1(
          db,
          actor,
          typeof parsed.data.classId === 'string' ? parsed.data.classId : ''
        )
      : await openOrCreateDirectConversationD1(db, actor, {
          targetUserId: typeof parsed.data.targetUserId === 'string' ? parsed.data.targetUserId : undefined,
          support: parsed.data.support === true,
        });
    if (!res.ok) return jsonResponse({ error: res.error }, res.status);
    return jsonResponse(
      { ok: true, conversation: res.conversation, created: res.created },
      res.created ? 201 : 200
    );
  }

  // GET / POST .../conversations/:id/messages
  const msgMatch = subPath.match(/^\/conversations\/([^/]+)\/messages$/);
  if (msgMatch) {
    const convId = decodeURIComponent(msgMatch[1]);
    if (request.method === 'GET') {
      const res = await listMessagesD1(db, actor, convId, {
        afterCreatedAt: url.searchParams.get('afterCreatedAt') || undefined,
        afterId: url.searchParams.get('afterId') || undefined,
        beforeCreatedAt: url.searchParams.get('beforeCreatedAt') || undefined,
        limit: url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : undefined,
      });
      if (!res.ok) return jsonResponse({ error: res.error }, res.status);
      return jsonResponse({
        ok: true,
        messages: res.messages,
        conversation: res.conversation,
        hasMoreOlder: res.hasMoreOlder,
      });
    }
    if (request.method === 'POST') {
      const parsed = await readBoundedJson(request);
      if (!parsed.ok) return parsed.response;
      const res = await sendMessageD1(db, actor, convId, parsed.data);
      if (!res.ok) {
        return jsonResponse(
          { error: res.error },
          res.status,
          res.retryAfterSec ? { 'Retry-After': String(res.retryAfterSec) } : {}
        );
      }
      return jsonResponse(
        { ok: true, message: res.message, deduplicated: res.deduplicated },
        res.deduplicated ? 200 : 201
      );
    }
  }

  // POST .../conversations/:id/read
  const readMatch = subPath.match(/^\/conversations\/([^/]+)\/read$/);
  if (readMatch && request.method === 'POST') {
    const convId = decodeURIComponent(readMatch[1]);
    const parsed = await readBoundedJson(request);
    if (!parsed.ok) return parsed.response;
    const messageId = typeof parsed.data.messageId === 'string' ? parsed.data.messageId.trim() : undefined;
    const res = await markConversationReadD1(db, actor, convId, messageId);
    if (!res.ok) return jsonResponse({ error: res.error }, res.status);
    return jsonResponse({
      ok: true,
      lastReadAt: res.lastReadAt,
      lastReadMessageId: res.lastReadMessageId,
    });
  }

  // GET / POST / DELETE .../blocks
  if (subPath === '/blocks') {
    if (request.method === 'GET') {
      const { blockedUsers } = await listEligibleContactsD1(db, actor);
      return jsonResponse({ ok: true, blockedUsers });
    }
    const parsed = await readBoundedJson(request);
    if (!parsed.ok) return parsed.response;
    const targetUserId = String(parsed.data.targetUserId || '').trim();
    if (!targetUserId || targetUserId === actor.id) {
      return jsonResponse({ error: 'Tài khoản mục tiêu không hợp lệ.' }, 400);
    }
    const blockRlKey = `chat_friend_action:${actor.id}`;
    const blockRl = await checkRateLimitPersistent(db, blockRlKey, MAX_CHAT_FRIEND_ACTION_PER_10M);
    if (!blockRl.allowed) {
      return jsonResponse(
        { error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${blockRl.retryAfterSec || 60} giây.` },
        429,
        { 'Retry-After': String(blockRl.retryAfterSec || 60) }
      );
    }
    await recordRateFailurePersistent(db, blockRlKey, 10 * 60_000);

    if (request.method === 'POST') {
      const actorRole = toRole(actor.role);
      // P1-2: Prevent arbitrary user-ID and admin-role enumeration via /blocks —
      // for non-admin actors, verify shared relationship BEFORE inspecting target existence or role.
      if (actorRole !== 'admin') {
        const { pairKey } = buildFriendPairKey(actor.id, targetUserId);
        const [sharedConv, isFriend, relatedReq] = await Promise.all([
          db
            .prepare(
              `SELECT 1 AS ok
               FROM chat_participants p1
               INNER JOIN chat_participants p2
                 ON p2.conversation_id = p1.conversation_id AND p2.user_id = ?
               WHERE p1.user_id = ? AND p1.left_at IS NULL
               LIMIT 1`
            )
            .bind(targetUserId, actor.id)
            .first<{ ok?: number }>(),
          areFriendsD1(db, actor.id, targetUserId),
          db
            .prepare(
              `SELECT 1 AS ok
               FROM chat_friend_requests
               WHERE (pair_key = ? AND status = 'pending')
                  OR (requester_id = ? AND addressee_id = ?)
               LIMIT 1`
            )
            .bind(pairKey, targetUserId, actor.id)
            .first<{ ok?: number }>(),
        ]);
        if (!sharedConv && !isFriend && !relatedReq) {
          const rel = await getSharedClassRelationD1(db, actor.id, targetUserId);
          if (!rel.allowed) {
            return jsonResponse(
              { error: 'Bạn chỉ có thể chặn tài khoản cùng lớp, bạn bè hoặc đã có tương tác.' },
              403
            );
          }
        }
      }
      const target = await getUserByIdD1(db, targetUserId);
      if (!target) {
        if (actorRole === 'admin') {
          return jsonResponse({ error: 'Không tìm thấy người dùng.' }, 404);
        }
        return jsonResponse(
          { error: 'Bạn chỉ có thể chặn tài khoản cùng lớp, bạn bè hoặc đã có tương tác.' },
          403
        );
      }
      const targetRole = toRole(target.role);
      if (targetRole === 'admin') {
        return jsonResponse(
          { error: 'Không thể chặn tài khoản Admin hỗ trợ chính thức của WordNest.' },
          400
        );
      }
      const now = new Date().toISOString();
      await db
        .prepare(
          `INSERT OR IGNORE INTO chat_user_blocks (blocker_id, blocked_id, created_at)
           VALUES (?, ?, ?)`
        )
        .bind(actor.id, targetUserId, now)
        .run();
      // Blocking automatically ends friendship and cancels any pending friend request (chat history preserved)
      await clearFriendshipAndPendingRequestsD1(db, actor.id, targetUserId);
      return jsonResponse({ ok: true, blockedUserId: targetUserId });
    }
    if (request.method === 'DELETE') {
      await db
        .prepare('DELETE FROM chat_user_blocks WHERE blocker_id = ? AND blocked_id = ?')
        .bind(actor.id, targetUserId)
        .run();
      return jsonResponse({ ok: true, unblockedUserId: targetUserId });
    }
  }

  // POST .../reports (user creates report) & GET .../reports (admin with moderation scope only)
  if (subPath === '/reports') {
    if (request.method === 'GET') {
      if (
        !hasAdminScope(
          { role: toRole(actor.role), adminScopes: actor.adminScopes },
          ['support', 'class_ops', 'content_ops']
        )
      ) {
        return jsonResponse(
          { error: 'Chỉ Quản trị viên có quyền kiểm duyệt mới được xem danh sách báo cáo.' },
          403
        );
      }
      const { results } = await db
        .prepare(
          `SELECT r.*,
                  u1.display_name AS reporter_display_name,
                  u2.display_name AS reported_display_name
           FROM chat_reports r
           LEFT JOIN users u1 ON u1.id = r.reporter_id
           LEFT JOIN users u2 ON u2.id = r.reported_user_id
           ORDER BY r.created_at DESC
           LIMIT 100`
        )
        .all<ChatReportRow>();
      const reports: ChatReportDTO[] = (results || []).map((r) => ({
        id: String(r.id),
        reporterId: String(r.reporter_id),
        reporterDisplayName: r.reporter_display_name ? String(r.reporter_display_name) : undefined,
        reportedUserId: String(r.reported_user_id),
        reportedDisplayName: r.reported_display_name ? String(r.reported_display_name) : undefined,
        conversationId: r.conversation_id ? String(r.conversation_id) : null,
        messageId: r.message_id ? String(r.message_id) : null,
        reason: isValidChatReportReason(r.reason) ? r.reason : 'other',
        note: String(r.note || ''),
        status:
          r.status === 'reviewed' || r.status === 'dismissed' ? r.status : 'open',
        reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
        reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
        createdAt: String(r.created_at),
      }));
      return jsonResponse({ ok: true, reports });
    }

    if (request.method === 'POST') {
      const parsed = await readBoundedJson(request);
      if (!parsed.ok) return parsed.response;
      const targetUserId = String(parsed.data.targetUserId || '').trim();
      const conversationId =
        typeof parsed.data.conversationId === 'string' && parsed.data.conversationId.trim()
          ? parsed.data.conversationId.trim()
          : null;
      const messageId =
        typeof parsed.data.messageId === 'string' && parsed.data.messageId.trim()
          ? parsed.data.messageId.trim()
          : null;
      const reason = parsed.data.reason;
      const note = sanitizeReportNote(parsed.data.note);

      if (!targetUserId || targetUserId === actor.id) {
        return jsonResponse({ error: 'Người bị báo cáo không hợp lệ.' }, 400);
      }
      if (!isValidChatReportReason(reason)) {
        return jsonResponse({ error: 'Lý do báo cáo không hợp lệ.' }, 400);
      }

      // Enforce persistent rate limit BEFORE any DB lookups to prevent unthrottled user/admin enumeration
      const rlKey = `chat_report:${actor.id}`;
      const rl = await checkRateLimitPersistent(db, rlKey, MAX_CHAT_REPORT_PER_10M);
      if (!rl.allowed) {
        return jsonResponse(
          { error: `Bạn đã gửi nhiều báo cáo gần đây. Vui lòng thử lại sau ${rl.retryAfterSec || 60} giây.` },
          429,
          { 'Retry-After': String(rl.retryAfterSec || 60) }
        );
      }

      // P1-2: Verify conversation/message membership BEFORE inspecting targetUserId existence or admin role
      const actorRole = toRole(actor.role);
      let verifiedConversationId = conversationId;
      const verifiedMessageId = messageId;
      if (!verifiedConversationId && !verifiedMessageId) {
        return jsonResponse(
          { error: 'Cần gắn báo cáo với cuộc trò chuyện hoặc tin nhắn cụ thể.' },
          400
        );
      }
      if (verifiedConversationId) {
        const convRow = await db
          .prepare('SELECT * FROM chat_conversations WHERE id = ?')
          .bind(verifiedConversationId)
          .first<ChatConversationRow>();
        if (!convRow) {
          return jsonResponse({ error: 'Không tìm thấy cuộc trò chuyện.' }, 404);
        }
        if (
          convRow.kind === 'class_group' &&
          !(await hasClassGroupReadAccessD1(db, convRow, actor.id, actorRole))
        ) {
          return jsonResponse(
            { error: 'Bạn không còn là thành viên hoạt động của lớp học này.' },
            403
          );
        }
        const part = await db
          .prepare(
            'SELECT 1 AS ok FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
          )
          .bind(verifiedConversationId, actor.id)
          .first<{ ok?: number }>();
        if (!part) {
          return jsonResponse({ error: 'Bạn không thuộc cuộc trò chuyện này.' }, 403);
        }
        const targetPart = await db
          .prepare(
            'SELECT 1 AS ok FROM chat_participants WHERE conversation_id = ? AND user_id = ?'
          )
          .bind(verifiedConversationId, targetUserId)
          .first<{ ok?: number }>();
        if (!targetPart) {
          return jsonResponse(
            { error: 'Người bị báo cáo không thuộc cuộc trò chuyện này.' },
            400
          );
        }
      }
      if (verifiedMessageId) {
        const msgRow = await db
          .prepare('SELECT id, conversation_id, sender_id FROM chat_messages WHERE id = ?')
          .bind(verifiedMessageId)
          .first<{ id: string; conversation_id: string; sender_id: string }>();
        if (!msgRow) {
          return jsonResponse({ error: 'Không tìm thấy tin nhắn cần báo cáo.' }, 404);
        }
        if (verifiedConversationId && msgRow.conversation_id !== verifiedConversationId) {
          return jsonResponse({ error: 'Tin nhắn không thuộc cuộc trò chuyện đã chọn.' }, 400);
        }
        if (msgRow.sender_id !== targetUserId) {
          return jsonResponse(
            { error: 'Tin nhắn được chọn không phải do tài khoản bị báo cáo gửi.' },
            400
          );
        }
        const convRow = await db
          .prepare('SELECT * FROM chat_conversations WHERE id = ?')
          .bind(msgRow.conversation_id)
          .first<ChatConversationRow>();
        if (
          convRow &&
          convRow.kind === 'class_group' &&
          !(await hasClassGroupReadAccessD1(db, convRow, actor.id, actorRole))
        ) {
          return jsonResponse(
            { error: 'Bạn không còn là thành viên hoạt động của lớp học này.' },
            403
          );
        }
        const part = await db
          .prepare(
            'SELECT 1 AS ok FROM chat_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
          )
          .bind(msgRow.conversation_id, actor.id)
          .first<{ ok?: number }>();
        if (!part) {
          return jsonResponse({ error: 'Bạn không có quyền báo cáo tin nhắn này.' }, 403);
        }
        verifiedConversationId = msgRow.conversation_id;
      }

      const target = await getUserByIdD1(db, targetUserId);
      if (!target) {
        return jsonResponse({ error: 'Không tìm thấy tài khoản bị báo cáo.' }, 404);
      }
      if (toRole(target.role) === 'admin') {
        return jsonResponse({ error: 'Không thể báo cáo tài khoản Quản trị viên WordNest.' }, 400);
      }

      await recordRateFailurePersistent(db, rlKey, 10 * 60_000);

      const now = new Date().toISOString();
      const reportId = `rpt_${randomHexWeb(8)}`;
      await db
        .prepare(
          `INSERT INTO chat_reports (
             id, reporter_id, reported_user_id, conversation_id, message_id,
             reason, note, status, reviewed_by, reviewed_at, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', NULL, NULL, ?)`
        )
        .bind(reportId, actor.id, targetUserId, verifiedConversationId, verifiedMessageId, reason, note, now)
        .run();

      const report: ChatReportDTO = {
        id: reportId,
        reporterId: actor.id,
        reportedUserId: targetUserId,
        conversationId: verifiedConversationId,
        messageId: verifiedMessageId,
        reason,
        note,
        status: 'open',
        reviewedBy: null,
        reviewedAt: null,
        createdAt: now,
      };
      return jsonResponse({ ok: true, report }, 201);
    }
  }

  // PATCH .../reports/:id — Admin resolves or dismisses a safety report
  const reportPatchMatch = subPath.match(/^\/reports\/([^/]+)$/);
  if (reportPatchMatch && request.method === 'PATCH') {
    if (
      !hasAdminScope(
        { role: toRole(actor.role), adminScopes: actor.adminScopes },
        ['support', 'class_ops', 'content_ops']
      )
    ) {
      return jsonResponse(
        { error: 'Chỉ Quản trị viên có quyền kiểm duyệt mới được xử lý báo cáo vi phạm.' },
        403
      );
    }
    const reportId = decodeURIComponent(reportPatchMatch[1]);
    const parsed = await readBoundedJson(request);
    if (!parsed.ok) return parsed.response;
    if (!isValidChatReportStatus(parsed.data.status)) {
      return jsonResponse({ error: 'Trạng thái xử lý không hợp lệ.' }, 400);
    }
    const nextStatus: ChatReportStatus = parsed.data.status;
    const existing = await db
      .prepare('SELECT id FROM chat_reports WHERE id = ?')
      .bind(reportId)
      .first<{ id?: string }>();
    if (!existing) {
      return jsonResponse({ error: 'Không tìm thấy báo cáo vi phạm.' }, 404);
    }
    const now = new Date().toISOString();
    const reviewedBy = nextStatus === 'open' ? null : actor.id;
    const reviewedAt = nextStatus === 'open' ? null : now;
    await db
      .prepare(
        `UPDATE chat_reports
         SET status = ?, reviewed_by = ?, reviewed_at = ?
         WHERE id = ?`
      )
      .bind(nextStatus, reviewedBy, reviewedAt, reportId)
      .run();
    const updated = await db
      .prepare(
        `SELECT r.*,
                u1.display_name AS reporter_display_name,
                u2.display_name AS reported_display_name
         FROM chat_reports r
         LEFT JOIN users u1 ON u1.id = r.reporter_id
         LEFT JOIN users u2 ON u2.id = r.reported_user_id
         WHERE r.id = ?`
      )
      .bind(reportId)
      .first<ChatReportRow>();
    if (!updated) {
      return jsonResponse({ error: 'Không thể tải báo cáo sau khi cập nhật.' }, 500);
    }
    const report: ChatReportDTO = {
      id: String(updated.id),
      reporterId: String(updated.reporter_id),
      reporterDisplayName: updated.reporter_display_name
        ? String(updated.reporter_display_name)
        : undefined,
      reportedUserId: String(updated.reported_user_id),
      reportedDisplayName: updated.reported_display_name
        ? String(updated.reported_display_name)
        : undefined,
      conversationId: updated.conversation_id ? String(updated.conversation_id) : null,
      messageId: updated.message_id ? String(updated.message_id) : null,
      reason: isValidChatReportReason(updated.reason) ? updated.reason : 'other',
      note: String(updated.note || ''),
      status: isValidChatReportStatus(updated.status) ? updated.status : 'open',
      reviewedBy: updated.reviewed_by ? String(updated.reviewed_by) : null,
      reviewedAt: updated.reviewed_at ? String(updated.reviewed_at) : null,
      createdAt: String(updated.created_at),
    };
    return jsonResponse({ ok: true, report });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FRIEND REQUESTS & SELF-STUDY FRIENDSHIPS (Migration 0008)
  // ═══════════════════════════════════════════════════════════════════════════

  // GET .../friends — list accepted friends + incoming/outgoing pending requests + recent resolved history
  if (request.method === 'GET' && subPath === '/friends') {
    const [friendsRes, pendingReqsRes, recentReqsRes] = await Promise.all([
      db
        .prepare(
          `SELECT f.created_at AS since, u.id, u.username, u.display_name, u.role, u.club_name
           FROM chat_friendships f
           INNER JOIN users u
             ON u.id = CASE WHEN f.user_low_id = ? THEN f.user_high_id ELSE f.user_low_id END
           WHERE (f.user_low_id = ? OR f.user_high_id = ?)
             AND u.disabled = 0
             AND NOT EXISTS (
               SELECT 1 FROM chat_user_blocks b
               WHERE (b.blocker_id = ? AND b.blocked_id = u.id)
                  OR (b.blocker_id = u.id AND b.blocked_id = ?)
             )
           ORDER BY f.created_at DESC`
        )
        .bind(actor.id, actor.id, actor.id, actor.id, actor.id)
        .all<MinimalUserRow & { since: string }>(),
      db
        .prepare(
          `SELECT r.id, r.requester_id, r.addressee_id, r.status, r.note, r.created_at, r.updated_at,
                  u.id AS peer_id, u.username AS peer_username, u.display_name AS peer_display_name,
                  u.role AS peer_role, u.club_name AS peer_club_name
           FROM chat_friend_requests r
           INNER JOIN users u
             ON u.id = CASE WHEN r.requester_id = ? THEN r.addressee_id ELSE r.requester_id END
           WHERE r.status = 'pending'
             AND (r.requester_id = ? OR r.addressee_id = ?)
             AND u.disabled = 0
             AND NOT EXISTS (
               SELECT 1 FROM chat_user_blocks b
               WHERE (b.blocker_id = ? AND b.blocked_id = u.id)
                  OR (b.blocker_id = u.id AND b.blocked_id = ?)
             )
           ORDER BY r.updated_at DESC
           LIMIT 100`
        )
        .bind(actor.id, actor.id, actor.id, actor.id, actor.id)
        .all<{
          id: string;
          requester_id: string;
          addressee_id: string;
          status: string;
          note: string;
          created_at: string;
          updated_at: string;
          peer_id: string;
          peer_username: string;
          peer_display_name: string;
          peer_role: string;
          peer_club_name: string | null;
        }>(),
      db
        .prepare(
          `SELECT r.id, r.requester_id, r.addressee_id, r.status, r.note, r.created_at, r.updated_at,
                  u.id AS peer_id, u.username AS peer_username, u.display_name AS peer_display_name,
                  u.role AS peer_role, u.club_name AS peer_club_name
           FROM chat_friend_requests r
           INNER JOIN users u
             ON u.id = CASE WHEN r.requester_id = ? THEN r.addressee_id ELSE r.requester_id END
           WHERE r.status IN ('accepted', 'declined', 'cancelled')
             AND (r.requester_id = ? OR r.addressee_id = ?)
             AND u.disabled = 0
             AND NOT EXISTS (
               SELECT 1 FROM chat_user_blocks b
               WHERE (b.blocker_id = ? AND b.blocked_id = u.id)
                  OR (b.blocker_id = u.id AND b.blocked_id = ?)
             )
           ORDER BY r.updated_at DESC
           LIMIT ?`
        )
        .bind(actor.id, actor.id, actor.id, actor.id, actor.id, CHAT_LIMITS.MAX_RECENT_FRIEND_REQUESTS)
        .all<{
          id: string;
          requester_id: string;
          addressee_id: string;
          status: string;
          note: string;
          created_at: string;
          updated_at: string;
          peer_id: string;
          peer_username: string;
          peer_display_name: string;
          peer_role: string;
          peer_club_name: string | null;
        }>(),
    ]);

    const friends: ChatFriendDTO[] = (friendsRes.results || []).map((r) => ({
      userId: String(r.id),
      username: String(r.username),
      displayName: String(r.display_name),
      role: toRole(r.role),
      clubName: r.club_name || null,
      since: String(r.since),
    }));

    const mapReqRow = (r: {
      id: string;
      requester_id: string;
      addressee_id: string;
      status: string;
      note: string;
      created_at: string;
      updated_at: string;
      peer_id: string;
      peer_username: string;
      peer_display_name: string;
      peer_role: string;
      peer_club_name: string | null;
    }): ChatFriendRequestDTO => {
      const direction: 'incoming' | 'outgoing' =
        r.addressee_id === actor.id ? 'incoming' : 'outgoing';
      const status =
        r.status === 'accepted' || r.status === 'declined' || r.status === 'cancelled'
          ? r.status
          : 'pending';
      return {
        id: String(r.id),
        direction,
        status,
        note: String(r.note || ''),
        peer: {
          id: String(r.peer_id),
          username: String(r.peer_username),
          displayName: String(r.peer_display_name),
          role: toRole(r.peer_role),
          clubName: r.peer_club_name || null,
        },
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      };
    };

    const incomingRequests: ChatFriendRequestDTO[] = [];
    const outgoingRequests: ChatFriendRequestDTO[] = [];
    for (const r of pendingReqsRes.results || []) {
      const dto = mapReqRow(r);
      if (dto.direction === 'incoming') incomingRequests.push(dto);
      else outgoingRequests.push(dto);
    }
    const recentRequests: ChatFriendRequestDTO[] = (recentReqsRes.results || []).map(mapReqRow);

    return jsonResponse({
      ok: true,
      friends,
      incomingRequests,
      outgoingRequests,
      recentRequests,
      incomingCount: incomingRequests.length,
    });
  }

  // DELETE .../friends — remove friendship (preserves existing chat history)
  if (request.method === 'DELETE' && subPath === '/friends') {
    const rlKey = `chat_friend_action:${actor.id}`;
    const rl = await checkRateLimitPersistent(db, rlKey, MAX_CHAT_FRIEND_ACTION_PER_10M);
    if (!rl.allowed) {
      return jsonResponse(
        { error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec || 60} giây.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec || 60) }
      );
    }
    await recordRateFailurePersistent(db, rlKey, 10 * 60_000);

    const parsed = await readBoundedJson(request);
    if (!parsed.ok) return parsed.response;
    const targetUserId = String(parsed.data.targetUserId || '').trim();
    if (!targetUserId || targetUserId === actor.id) {
      return jsonResponse({ error: 'Tài khoản cần gỡ kết bạn không hợp lệ.' }, 400);
    }
    const { pairKey } = buildFriendPairKey(actor.id, targetUserId);
    await db.prepare('DELETE FROM chat_friendships WHERE pair_key = ?').bind(pairKey).run();
    return jsonResponse({ ok: true, removedUserId: targetUserId });
  }

  // GET .../friends/lookup?handle=... — exact @username lookup only (no bulk search, hides blocked peers)
  if (request.method === 'GET' && subPath === '/friends/lookup') {
    const parsedHandle = normalizeFriendHandleQuery(url.searchParams.get('handle') || '');
    if (!parsedHandle.ok) {
      return jsonResponse({ error: parsedHandle.error }, 400);
    }

    const rlKey = `chat_friend_lookup:${actor.id}`;
    const rl = await checkRateLimitPersistent(db, rlKey, MAX_CHAT_FRIEND_LOOKUP_PER_10M);
    if (!rl.allowed) {
      return jsonResponse(
        { error: `Bạn tìm bạn quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec || 60} giây.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec || 60) }
      );
    }
    await recordRateFailurePersistent(db, rlKey, 10 * 60_000);

    const target = await getUserByLowerUsernameD1(db, parsedHandle.username);
    if (!target || Number(target.disabled) === 1 || target.id === actor.id) {
      const notFound: ChatFriendLookupResult = { found: false };
      return jsonResponse({ ok: true, ...notFound });
    }

    const blocks = await getBlockPairStatusD1(db, actor.id, target.id);
    if (blocks.isBlockingMe) {
      // Do not reveal block status to blocked caller — respond identically to not found
      const hidden: ChatFriendLookupResult = { found: false };
      return jsonResponse({ ok: true, ...hidden });
    }

    const targetRole = toRole(target.role);
    const { pairKey } = buildFriendPairKey(actor.id, target.id);
    const [isFriend, pendingRow, sharedClass] = await Promise.all([
      areFriendsD1(db, actor.id, target.id),
      db
        .prepare(
          "SELECT id, requester_id FROM chat_friend_requests WHERE pair_key = ? AND status = 'pending' LIMIT 1"
        )
        .bind(pairKey)
        .first<{ id: string; requester_id: string }>(),
      getSharedClassRelationD1(db, actor.id, target.id),
    ]);

    let relation: ChatFriendRelationshipState = 'none';
    if (blocks.isBlockedByMe) relation = 'blocked';
    else if (isFriend) relation = 'friends';
    else if (pendingRow) {
      relation = pendingRow.requester_id === actor.id ? 'outgoing_pending' : 'incoming_pending';
    }

    const canChatNow =
      !blocks.isBlockedByMe &&
      (toRole(actor.role) === 'admin' || targetRole === 'admin' || isFriend || sharedClass.allowed);

    const result: ChatFriendLookupResult = {
      found: true,
      user: {
        id: target.id,
        username: target.username,
        displayName: target.display_name,
        role: targetRole,
        clubName: target.club_name || null,
        relation,
        pendingRequestId: pendingRow?.id || null,
        canChatNow,
      },
    };
    return jsonResponse({ ok: true, ...result });
  }

  // POST .../friends/requests — send friend request (or auto-accept mutual pending request)
  if (request.method === 'POST' && subPath === '/friends/requests') {
    const parsed = await readBoundedJson(request);
    if (!parsed.ok) return parsed.response;

    const rawHandle = typeof parsed.data.handle === 'string' ? parsed.data.handle : '';
    const rawTargetId = typeof parsed.data.targetUserId === 'string' ? parsed.data.targetUserId.trim() : '';
    const note = sanitizeFriendRequestNote(parsed.data.note);

    let target: MinimalUserRow | null = null;
    if (rawHandle) {
      const h = normalizeFriendHandleQuery(rawHandle);
      if (!h.ok) return jsonResponse({ error: h.error }, 400);
      target = await getUserByLowerUsernameD1(db, h.username);
    } else if (rawTargetId) {
      target = await getUserByIdD1(db, rawTargetId);
    } else {
      return jsonResponse({ error: 'Vui lòng nhập tên người dùng WordNest muốn kết bạn.' }, 400);
    }

    const rlKey = `chat_friend_req:${actor.id}`;
    const rl = await checkRateLimitPersistent(db, rlKey, MAX_CHAT_FRIEND_REQ_PER_10M);
    if (!rl.allowed) {
      return jsonResponse(
        { error: `Bạn gửi lời mời kết bạn quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec || 60} giây.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec || 60) }
      );
    }
    await recordRateFailurePersistent(db, rlKey, 10 * 60_000);

    // Uniform 403 for nonexistent/disabled targets and targets blocking actor (anti-enumeration)
    if (!target || Number(target.disabled) === 1) {
      return jsonResponse(
        { error: 'Không thể gửi lời mời kết bạn cho tài khoản này lúc này.' },
        403
      );
    }
    if (target.id === actor.id) {
      return jsonResponse({ error: 'Bạn không thể tự gửi lời mời kết bạn cho chính mình.' }, 400);
    }
    if (toRole(target.role) === 'admin') {
      return jsonResponse(
        { error: 'Bạn có thể nhắn trực tiếp Hỗ trợ Admin mà không cần gửi lời mời kết bạn.' },
        400
      );
    }

    const blocks = await getBlockPairStatusD1(db, actor.id, target.id);
    if (blocks.isBlockedByMe) {
      return jsonResponse(
        { error: 'Bạn đang chặn tài khoản này. Hãy bỏ chặn trước khi gửi lời mời kết bạn.' },
        403
      );
    }
    if (blocks.isBlockingMe) {
      return jsonResponse(
        { error: 'Không thể gửi lời mời kết bạn cho tài khoản này lúc này.' },
        403
      );
    }

    const { pairKey, lowId, highId } = buildFriendPairKey(actor.id, target.id);
    if (await areFriendsD1(db, actor.id, target.id)) {
      return jsonResponse({
        ok: true,
        alreadyFriends: true,
        message: 'Hai bạn đã là bạn bè trên WordNest.',
      });
    }

    const acceptPendingAtomically = async (pendingReqId: string, ts: string): Promise<boolean> => {
      const batchRes = (await db.batch([
        db
          .prepare(
            "UPDATE chat_friend_requests SET status = 'accepted', responded_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'"
          )
          .bind(ts, ts, pendingReqId),
        db
          .prepare(
            `INSERT OR IGNORE INTO chat_friendships (pair_key, user_low_id, user_high_id, created_by, created_at)
             SELECT ?, ?, ?, ?, ?
             WHERE EXISTS (
               SELECT 1 FROM chat_friend_requests
               WHERE id = ? AND status = 'accepted' AND responded_at = ?
             )`
          )
          .bind(pairKey, lowId, highId, actor.id, ts, pendingReqId, ts),
      ])) as Array<{ meta?: { changes?: number } }>;
      return Number(batchRes?.[0]?.meta?.changes || 0) > 0;
    };

    const existingPending = await db
      .prepare(
        "SELECT * FROM chat_friend_requests WHERE pair_key = ? AND status = 'pending' LIMIT 1"
      )
      .bind(pairKey)
      .first<{
        id: string;
        requester_id: string;
        addressee_id: string;
        note: string;
        created_at: string;
        updated_at: string;
      }>();

    const now = new Date().toISOString();
    if (existingPending) {
      // Idempotent duplicate outgoing request
      if (existingPending.requester_id === actor.id) {
        return jsonResponse({
          ok: true,
          deduplicated: true,
          request: {
            id: existingPending.id,
            direction: 'outgoing',
            status: 'pending',
            note: existingPending.note,
            peer: {
              id: target.id,
              username: target.username,
              displayName: target.display_name,
              role: toRole(target.role),
              clubName: target.club_name || null,
            },
            createdAt: existingPending.created_at,
            updatedAt: existingPending.updated_at,
          } satisfies ChatFriendRequestDTO,
        });
      }
      // Mutual request: target already sent a pending request to actor -> auto-accept atomically
      const accepted = await acceptPendingAtomically(existingPending.id, now);
      if (!accepted) {
        return jsonResponse({ error: 'Lời mời kết bạn này vừa thay đổi trạng thái. Vui lòng thử lại.' }, 409);
      }
      return jsonResponse({
        ok: true,
        autoAccepted: true,
        friend: {
          userId: target.id,
          username: target.username,
          displayName: target.display_name,
          role: toRole(target.role),
          clubName: target.club_name || null,
          since: now,
        } satisfies ChatFriendDTO,
      });
    }

    // Anti-harassment cooldown: throttle repeated invites after 3+ declines in 24h
    const declineCutoffIso = new Date(
      Date.now() - CHAT_LIMITS.DECLINED_COOLDOWN_WINDOW_MS
    ).toISOString();
    const declinedCnt = await db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM chat_friend_requests
         WHERE requester_id = ?
           AND addressee_id = ?
           AND status = 'declined'
           AND COALESCE(responded_at, updated_at) >= ?`
      )
      .bind(actor.id, target.id, declineCutoffIso)
      .first<{ cnt?: number }>();
    if (Number(declinedCnt?.cnt || 0) >= CHAT_LIMITS.MAX_DECLINED_REQUESTS_PER_PAIR_24H) {
      return jsonResponse(
        {
          error:
            'Người này đã từ chối lời mời kết bạn nhiều lần gần đây. Vui lòng thử lại sau 24 giờ.',
        },
        429,
        { 'Retry-After': String(24 * 60 * 60) }
      );
    }

    // Cap total active outgoing pending requests per user to prevent spam
    const pendingCnt = await db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM chat_friend_requests WHERE requester_id = ? AND status = 'pending'"
      )
      .bind(actor.id)
      .first<{ cnt?: number }>();
    if (Number(pendingCnt?.cnt || 0) >= CHAT_LIMITS.MAX_PENDING_OUTGOING_REQUESTS) {
      return jsonResponse(
        {
          error: `Bạn đang có quá nhiều lời mời kết bạn chờ duyệt (tối đa ${CHAT_LIMITS.MAX_PENDING_OUTGOING_REQUESTS}). Hãy hủy bớt lời mời cũ trước khi gửi thêm.`,
        },
        429
      );
    }

    const reqId = `freq_${randomHexWeb(8)}`;
    try {
      await db
        .prepare(
          `INSERT INTO chat_friend_requests (
             id, pair_key, requester_id, addressee_id, status, note, created_at, responded_at, updated_at
           ) VALUES (?, ?, ?, ?, 'pending', ?, ?, NULL, ?)`
        )
        .bind(reqId, pairKey, actor.id, target.id, note, now, now)
        .run();
    } catch {
      const raced = await db
        .prepare(
          "SELECT id, requester_id, note, created_at, updated_at FROM chat_friend_requests WHERE pair_key = ? AND status = 'pending' LIMIT 1"
        )
        .bind(pairKey)
        .first<{ id: string; requester_id: string; note: string; created_at: string; updated_at: string }>();
      if (raced && raced.requester_id === actor.id) {
        return jsonResponse({
          ok: true,
          deduplicated: true,
          request: {
            id: raced.id,
            direction: 'outgoing',
            status: 'pending',
            note: raced.note,
            peer: {
              id: target.id,
              username: target.username,
              displayName: target.display_name,
              role: toRole(target.role),
              clubName: target.club_name || null,
            },
            createdAt: raced.created_at,
            updatedAt: raced.updated_at,
          } satisfies ChatFriendRequestDTO,
        });
      }
      // Simultaneous mutual invite race: peer won INSERT first -> auto-accept cleanly!
      if (raced && raced.requester_id === target.id) {
        const raceNow = new Date().toISOString();
        const accepted = await acceptPendingAtomically(raced.id, raceNow);
        if (accepted) {
          return jsonResponse({
            ok: true,
            autoAccepted: true,
            friend: {
              userId: target.id,
              username: target.username,
              displayName: target.display_name,
              role: toRole(target.role),
              clubName: target.club_name || null,
              since: raceNow,
            } satisfies ChatFriendDTO,
          });
        }
      }
      return jsonResponse({ error: 'Không thể gửi lời mời kết bạn lúc này.' }, 409);
    }

    const createdDto: ChatFriendRequestDTO = {
      id: reqId,
      direction: 'outgoing',
      status: 'pending',
      note,
      peer: {
        id: target.id,
        username: target.username,
        displayName: target.display_name,
        role: toRole(target.role),
        clubName: target.club_name || null,
      },
      createdAt: now,
      updatedAt: now,
    };
    return jsonResponse({ ok: true, request: createdDto }, 201);
  }

  // PATCH .../friends/requests/:id — accept / decline (addressee only) or cancel (requester only)
  const friendReqPatch = subPath.match(/^\/friends\/requests\/([^/]+)$/);
  if (friendReqPatch && request.method === 'PATCH') {
    const rlKey = `chat_friend_action:${actor.id}`;
    const rl = await checkRateLimitPersistent(db, rlKey, MAX_CHAT_FRIEND_ACTION_PER_10M);
    if (!rl.allowed) {
      return jsonResponse(
        { error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec || 60} giây.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec || 60) }
      );
    }
    await recordRateFailurePersistent(db, rlKey, 10 * 60_000);

    const reqId = decodeURIComponent(friendReqPatch[1]);
    const parsed = await readBoundedJson(request);
    if (!parsed.ok) return parsed.response;
    if (!isValidFriendRequestAction(parsed.data.action)) {
      return jsonResponse({ error: 'Hành động xử lý lời mời kết bạn không hợp lệ.' }, 400);
    }
    const action: ChatFriendRequestAction = parsed.data.action;

    const existing = await db
      .prepare('SELECT * FROM chat_friend_requests WHERE id = ?')
      .bind(reqId)
      .first<{
        id: string;
        pair_key: string;
        requester_id: string;
        addressee_id: string;
        status: string;
      }>();
    if (!existing) {
      return jsonResponse({ error: 'Không tìm thấy lời mời kết bạn.' }, 404);
    }

    const isRequester = existing.requester_id === actor.id;
    const isAddressee = existing.addressee_id === actor.id;
    if (!isRequester && !isAddressee) {
      return jsonResponse({ error: 'Bạn không có quyền thao tác với lời mời này.' }, 403);
    }
    if (action === 'cancel' && !isRequester) {
      return jsonResponse({ error: 'Chỉ người gửi mới có thể hủy lời mời kết bạn.' }, 403);
    }
    if ((action === 'accept' || action === 'decline') && !isAddressee) {
      return jsonResponse(
        { error: 'Chỉ người nhận mới có thể chấp nhận hoặc từ chối lời mời kết bạn.' },
        403
      );
    }
    if (existing.status !== 'pending') {
      return jsonResponse({ error: 'Lời mời kết bạn này đã được xử lý trước đó.' }, 409);
    }

    const peerId = isRequester ? existing.addressee_id : existing.requester_id;
    const now = new Date().toISOString();

    if (action === 'accept') {
      const peer = await getUserByIdD1(db, peerId);
      if (!peer || Number(peer.disabled) === 1) {
        return jsonResponse({ error: 'Tài khoản người gửi hiện không còn hoạt động.' }, 404);
      }
      const blocks = await getBlockPairStatusD1(db, actor.id, peerId);
      if (blocks.isBlockedByMe || blocks.isBlockingMe) {
        return jsonResponse(
          { error: 'Không thể chấp nhận lời mời kết bạn do trạng thái chặn hiện tại.' },
          403
        );
      }
      const { pairKey, lowId, highId } = buildFriendPairKey(actor.id, peerId);
      const batchRes = (await db.batch([
        db
          .prepare(
            "UPDATE chat_friend_requests SET status = 'accepted', responded_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'"
          )
          .bind(now, now, reqId),
        db
          .prepare(
            `INSERT OR IGNORE INTO chat_friendships (pair_key, user_low_id, user_high_id, created_by, created_at)
             SELECT ?, ?, ?, ?, ?
             WHERE EXISTS (
               SELECT 1 FROM chat_friend_requests
               WHERE id = ? AND status = 'accepted' AND responded_at = ?
             )`
          )
          .bind(pairKey, lowId, highId, actor.id, now, reqId, now),
      ])) as Array<{ meta?: { changes?: number } }>;
      if (Number(batchRes?.[0]?.meta?.changes || 0) === 0) {
        return jsonResponse({ error: 'Lời mời kết bạn này đã được xử lý trước đó.' }, 409);
      }
      return jsonResponse({
        ok: true,
        status: 'accepted',
        friend: {
          userId: peer.id,
          username: peer.username,
          displayName: peer.display_name,
          role: toRole(peer.role),
          clubName: peer.club_name || null,
          since: now,
        } satisfies ChatFriendDTO,
      });
    }

    const nextStatus = action === 'decline' ? 'declined' : 'cancelled';
    const upd = await db
      .prepare(
        "UPDATE chat_friend_requests SET status = ?, responded_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'"
      )
      .bind(nextStatus, now, now, reqId)
      .run();
    if (Number(upd.meta?.changes || 0) === 0) {
      return jsonResponse({ error: 'Lời mời kết bạn này đã được xử lý trước đó.' }, 409);
    }
    return jsonResponse({ ok: true, status: nextStatus });
  }

  return null;
}

export async function handlePublicChatRoutes(
  request: Request,
  url: URL,
  env: Env
): Promise<Response | null> {
  if (!url.pathname.startsWith('/public/chat/')) return null;
  await ensureSchema(env.DB);

  const auth = await authenticateBearerUser(request, env);
  if (!auth.ok) return authErrorResponse(auth);

  // Security (SEC-002): Enforce featureFlags.enableCommunityChat on Worker /public/chat/* (Admin bypass)
  if (auth.user.role !== 'admin') {
    try {
      const cfgRow = await env.DB.prepare('SELECT value_json FROM app_settings WHERE key = ?')
        .bind('system_config_v1')
        .first<{ value_json?: string }>();
      if (cfgRow?.value_json) {
        const parsed = JSON.parse(String(cfgRow.value_json)) as {
          featureFlags?: { enableCommunityChat?: boolean };
        };
        if (parsed?.featureFlags?.enableCommunityChat === false) {
          return jsonResponse(
            {
              ok: false,
              code: 'CHAT_DISABLED',
              error: 'Tính năng trò chuyện cộng đồng đang tạm bảo trì. Vui lòng quay lại sau.',
            },
            503
          );
        }
      }
    } catch {
      // Fail-open on malformed optional settings JSON
    }
  }

  const actor: MinimalUserRow = {
    id: auth.user.id,
    username: auth.user.username,
    display_name: auth.user.displayName,
    role: auth.user.role,
    disabled: auth.user.disabled ? 1 : 0,
    club_name: auth.user.clubName,
    adminScopes: auth.user.adminScopes,
  };
  const subPath = url.pathname.slice('/public/chat'.length);
  return handleChatAction(request, subPath, url, env.DB, actor);
}

export async function handleServerChatRoutes(
  request: Request,
  url: URL,
  env: Env,
  adminAuth?: Extract<AdminAuthResult, { ok: true }>
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/chat/')) return null;
  // Security P0: `/api/chat/*` accepts `X-WordNest-Actor-User-Id` for trusted server-to-server calls ONLY.
  // Direct `admin_bearer` callers MUST NEVER impersonate arbitrary users (use `/public/chat/*` instead).
  if (adminAuth && adminAuth.mode !== 'secret') {
    return jsonResponse(
      {
        error: 'Endpoint nội bộ /api/chat/* chỉ chấp nhận xác thực máy chủ. Hãy dùng /public/chat/*.',
        code: 'ADMIN_SCOPE_DENIED',
      },
      403
    );
  }
  await ensureSchema(env.DB);

  // Strictly derive actor from the server-to-server authenticated header (never from query/body)
  const actorUserId = (request.headers.get('X-WordNest-Actor-User-Id') || '').trim();
  if (!actorUserId) {
    return jsonResponse({ error: 'Missing X-WordNest-Actor-User-Id header.' }, 400);
  }
  const actor = await getUserByIdD1(env.DB, actorUserId);
  if (!actor || Number(actor.disabled) === 1) {
    return jsonResponse({ error: 'Tài khoản thao tác không tồn tại hoặc đã bị khóa.' }, 401);
  }

  const subPath = url.pathname.slice('/api/chat'.length);
  return handleChatAction(request, subPath, url, env.DB, actor);
}
