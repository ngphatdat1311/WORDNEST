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
  authenticateBearerUser,
  authErrorResponse,
  jsonResponse,
} from './helpers.ts';
import { ensureSchema } from './schema.ts';
import type { AdminAuthResult, D1Database, Env } from './types.ts';
import { getUserByIdD1, type MinimalUserRow } from './chat/chat-shared.ts';
import { handleConversationRoutes } from './chat/chat-messages.ts';
import { handleModerationRoutes } from './chat/chat-moderation.ts';
import { handleFriendRoutes } from './chat/chat-friends.ts';

async function handleChatAction(
  request: Request,
  subPath: string,
  url: URL,
  db: D1Database,
  actor: MinimalUserRow
): Promise<Response | null> {
  const convRes = await handleConversationRoutes(request, subPath, url, db, actor);
  if (convRes) return convRes;

  const modRes = await handleModerationRoutes(request, subPath, url, db, actor);
  if (modRes) return modRes;

  const friendRes = await handleFriendRoutes(request, subPath, url, db, actor);
  if (friendRes) return friendRes;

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

