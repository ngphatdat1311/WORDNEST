/**
 * WordNest Cloudflare D1 Worker — Chat Blocks & Safety Moderation Reports
 */

import {
  buildFriendPairKey,
  isValidChatReportReason,
  isValidChatReportStatus,
  sanitizeReportNote,
  type ChatReportDTO,
  type ChatReportStatus,
} from '../../../../src/lib/chat-types.ts';
import { hasAdminScope } from '../../../../src/lib/admin-rbac.ts';
import { randomHexWeb } from '../../../../src/lib/shared-auth-core.ts';
import {
  checkRateLimitPersistent,
  jsonResponse,
  recordRateFailurePersistent,
} from '../helpers.ts';
import type { D1Database } from '../types.ts';
import {
  areFriendsD1,
  clearFriendshipAndPendingRequestsD1,
  getSharedClassRelationD1,
  getUserByIdD1,
  hasClassGroupReadAccessD1,
  MAX_CHAT_FRIEND_ACTION_PER_10M,
  MAX_CHAT_REPORT_PER_10M,
  readBoundedJson,
  toRole,
  type ChatConversationRow,
  type ChatReportRow,
  type MinimalUserRow,
} from './chat-shared.ts';
import { listEligibleContactsD1 } from './chat-conversations.ts';

export async function handleModerationRoutes(
  request: Request,
  subPath: string,
  url: URL,
  db: D1Database,
  actor: MinimalUserRow
): Promise<Response | null> {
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

  return null;
}
