/**
 * WordNest Cloudflare D1 Worker — Chat Messages, Read Receipts & Conversation Route Handlers
 */

import {
  buildMessagePreview,
  CHAT_LIMITS,
  DEFAULT_ADMIN_AUTO_REPLY_BODY,
  sanitizeChatContentRef,
  sanitizeChatMessageBody,
  sanitizeClientMessageId,
  type ChatConversationDTO,
  type ChatMessageDTO,
} from '../../../../src/lib/chat-types.ts';
import { randomHexWeb } from '../../../../src/lib/shared-auth-core.ts';
import {
  checkRateLimitPersistent,
  jsonResponse,
  recordRateFailurePersistent,
} from '../helpers.ts';
import type { D1Database } from '../types.ts';
import {
  checkDirectSendEligibilityD1,
  getBlockPairStatusD1,
  hasClassGroupReadAccessD1,
  mapMessageRow,
  MAX_CHAT_SEND_PER_MIN,
  readBoundedJson,
  toRole,
  type ChatConversationRow,
  type ChatMessageRow,
  type ChatParticipantRow,
  type MinimalUserRow,
} from './chat-shared.ts';
import {
  hydrateConversationForActorD1,
  listConversationsD1,
  listEligibleContactsD1,
  openOrCreateClassGroupConversationD1,
  openOrCreateDirectConversationD1,
} from './chat-conversations.ts';

export async function listMessagesD1(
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

export async function sendMessageD1(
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
  let peerAdminId: string | null = null;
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
    if (actorRole !== 'admin' && peerRole === 'admin' && !peerDisabled) {
      peerAdminId = peerPart.user_id;
    }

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
        ...(contentRef.imageDataUrl ? { imageDataUrl: contentRef.imageDataUrl } : {}),
        ...(contentRef.imageWidth !== undefined ? { imageWidth: contentRef.imageWidth } : {}),
        ...(contentRef.imageHeight !== undefined ? { imageHeight: contentRef.imageHeight } : {}),
        ...(contentRef.replyTo ? { replyTo: contentRef.replyTo } : {}),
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

  // Auto-reply from Admin Support when a non-admin messages an admin/support thread
  // and that admin has not replied within the cooldown window (6h).
  if (actorRole !== 'admin' && peerAdminId) {
    try {
      const cutoffIso = new Date(Date.now() - CHAT_LIMITS.ADMIN_AUTO_REPLY_COOLDOWN_MS).toISOString();
      const recentAdminMsg = await db
        .prepare(
          `SELECT id FROM chat_messages
           WHERE conversation_id = ? AND sender_id = ? AND created_at >= ?
           LIMIT 1`
        )
        .bind(conversationId, peerAdminId, cutoffIso)
        .first<{ id: string }>();

      if (!recentAdminMsg) {
        const autoReplyAt = new Date(Math.max(Date.now() + 1, Date.parse(now) + 1)).toISOString();
        const autoReplyId = `msg_${randomHexWeb(9)}`;
        const autoReplyPreview = buildMessagePreview(DEFAULT_ADMIN_AUTO_REPLY_BODY, null);
        const autoReplyClientMsgId = `auto_reply_${msgId}`;

        await db.batch([
          db
            .prepare(
              `INSERT INTO chat_messages (
                 id, conversation_id, sender_id, body, client_msg_id,
                 ref_type, ref_id, ref_title, ref_meta_json, created_at
               ) VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?)`
            )
            .bind(
              autoReplyId,
              conversationId,
              peerAdminId,
              DEFAULT_ADMIN_AUTO_REPLY_BODY,
              autoReplyClientMsgId,
              autoReplyAt
            ),
          db
            .prepare(
              `UPDATE chat_conversations
               SET last_message_id = ?, last_message_preview = ?, last_message_sender_id = ?,
                   last_message_at = ?, updated_at = ?
               WHERE id = ?`
            )
            .bind(autoReplyId, autoReplyPreview, peerAdminId, autoReplyAt, autoReplyAt, conversationId),
        ]);
      }
    } catch {
      // Auto-reply must never fail the user's message send
    }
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

export async function markConversationReadD1(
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

export async function handleConversationRoutes(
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

  return null;
}
