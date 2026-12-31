/**
 * WordNest Cloudflare D1 Worker — Chat Contacts, Rooms & Conversations
 */

import {
  buildDirectConversationKey,
  CHAT_LIMITS,
  formatRoleBadgeLabel,
  type ChatBlockEntry,
  type ChatClassRoomSummary,
  type ChatConversationDTO,
  type ChatPeerSummary,
} from '../../../../src/lib/chat-types.ts';
import { randomHexWeb, type SharedUserRole } from '../../../../src/lib/shared-auth-core.ts';
import {
  checkRateLimitPersistent,
  recordRateFailurePersistent,
} from '../helpers.ts';
import type { D1Database, D1PreparedStatement } from '../types.ts';
import {
  areFriendsD1,
  checkDirectSendEligibilityD1,
  findPrimarySupportAdminD1,
  getBlockPairStatusD1,
  getSharedClassRelationD1,
  getUserByIdD1,
  hasAdminClassOpsD1,
  hasAdminSupportChatD1,
  hasClassGroupReadAccessD1,
  MAX_CHAT_CREATE_PER_10M,
  SAFE_DIRECT_PEER_REASON_CLASS_ENDED,
  SAFE_DIRECT_PEER_REASON_SUPPORT_ENDED,
  toMemberRole,
  toRole,
  type ChatConversationRow,
  type ChatParticipantRow,
  type MinimalUserRow,
} from './chat-shared.ts';

export async function listEligibleClassRoomsD1(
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

export async function listEligibleContactsD1(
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

export async function hydrateConversationForActorD1(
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

export async function countIncomingPendingFriendRequestsD1(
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

export async function listConversationsD1(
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

export async function openOrCreateClassGroupConversationD1(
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

export async function openOrCreateDirectConversationD1(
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
