/**
 * WordNest Cloudflare D1 Worker — Self-Study Friendships & Friend Requests
 */

import {
  buildFriendPairKey,
  CHAT_LIMITS,
  isValidFriendRequestAction,
  normalizeFriendHandleQuery,
  sanitizeFriendRequestNote,
  type ChatFriendDTO,
  type ChatFriendLookupResult,
  type ChatFriendRelationshipState,
  type ChatFriendRequestAction,
  type ChatFriendRequestDTO,
} from '../../../../src/lib/chat-types.ts';
import { randomHexWeb } from '../../../../src/lib/shared-auth-core.ts';
import {
  checkRateLimitPersistent,
  jsonResponse,
  recordRateFailurePersistent,
} from '../helpers.ts';
import type { D1Database } from '../types.ts';
import {
  areFriendsD1,
  getBlockPairStatusD1,
  getSharedClassRelationD1,
  getUserByIdD1,
  getUserByLowerUsernameD1,
  MAX_CHAT_FRIEND_ACTION_PER_10M,
  MAX_CHAT_FRIEND_LOOKUP_PER_10M,
  MAX_CHAT_FRIEND_REQ_PER_10M,
  readBoundedJson,
  toRole,
  type MinimalUserRow,
} from './chat-shared.ts';

export async function handleFriendRoutes(
  request: Request,
  subPath: string,
  url: URL,
  db: D1Database,
  actor: MinimalUserRow
): Promise<Response | null> {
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
