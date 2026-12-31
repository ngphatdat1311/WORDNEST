import {
  ALL_ADMIN_SCOPES,
  hasAdminScope,
  isAdminOwner,
  sanitizeAdminScopes,
  sanitizeAuditText,
} from '../../../src/lib/admin-rbac.ts';
import {
  isValidUserRole,
  normalizePlanTier,
  SESSION_REMEMBER_TTL_SEC,
} from '../../../src/lib/shared-auth-core.ts';
import { anonymizeUserD1, checkCanAnonymizeUserD1 } from './account-anonymize.ts';
import {
  ADMIN_SESSION_MAX_TTL_SEC,
  checkRateLimitPersistent,
  clearRateLimitPersistent,
  clearTotpReplayD1,
  consumeTotpStepD1,
  createSessionToken,
  jsonResponse,
  mapDeviceRow,
  mapProgressRow,
  mapUserRow,
  recordRateFailurePersistent,
  requireWorkerAdminScope,
  toPublicUser,
  writeAuditLogSafe,
} from './helpers.ts';
import {
  ensureAdminIdempotencyTable,
  ensureAppSettingsTable,
  ensureCommercialTables,
  ensureSchema,
  ensureSecurityStateTables,
  ensureUsers2faColumns,
} from './schema.ts';
import {
  resolveMaxProgressBytes,
  type AdminAuthResult,
  type Env,
} from './types.ts';

function projectUserForCaller(
  row: Record<string, unknown> | null,
  adminAuth: Extract<AdminAuthResult, { ok: true }>,
  forcePublic = false
) {
  if (!row) return null;
  const mapped = mapUserRow(row);
  return adminAuth.mode === 'admin_bearer' || forcePublic ? toPublicUser(mapped) : mapped;
}

export async function handleAdminRoutes(
  request: Request,
  url: URL,
  env: Env,
  adminAuth: Extract<AdminAuthResult, { ok: true }>
): Promise<Response | null> {
  const wantsPublicFields =
    url.searchParams.get('fields') === 'public' || url.searchParams.get('public') === '1';

  // ── INDEXED USER LOOKUP ENDPOINTS (T9-05: eliminates O(N) full-table SELECT * FROM users) ──
  // Placed strictly BEFORE `/api/users/:id` regex to avoid any route collision.
  if (request.method === 'GET' && url.pathname === '/api/users/lookup') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
    if (scopeErr) return scopeErr;
    await ensureUsers2faColumns(env.DB);
    if (url.searchParams.get('exists') === '1') {
      const existsRow = await env.DB.prepare('SELECT 1 AS ok FROM users LIMIT 1').first();
      return jsonResponse({ ok: true, exists: Boolean(existsRow) });
    }
    const id = (url.searchParams.get('id') || '').trim();
    const email = (url.searchParams.get('email') || '').trim().toLowerCase();
    const username = (url.searchParams.get('username') || '').trim().toLowerCase();
    const googleSub = (
      url.searchParams.get('googleSub') ||
      url.searchParams.get('googleId') ||
      ''
    ).trim();

    let row: Record<string, unknown> | null = null;
    if (id) {
      row = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(id).first();
    } else if (username) {
      row = await env.DB.prepare(
        'SELECT * FROM users WHERE username = ? OR LOWER(username) = LOWER(?) LIMIT 1'
      )
        .bind(username, username)
        .first();
    } else if (email) {
      row = await env.DB.prepare(
        'SELECT * FROM users WHERE email IS NOT NULL AND LOWER(email) = LOWER(?) LIMIT 1'
      )
        .bind(email)
        .first();
    } else if (googleSub) {
      row = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ? LIMIT 1')
        .bind(googleSub)
        .first();
    } else {
      return jsonResponse(
        { error: 'Missing lookup parameter (id, email, username, googleSub, or exists=1).' },
        400
      );
    }

    return jsonResponse({
      user: projectUserForCaller(row, adminAuth, wantsPublicFields),
    });
  }

  const byIdMatch = url.pathname.match(/^\/api\/users\/by-id\/([^/]+)$/);
  if (byIdMatch && request.method === 'GET') {
    const id = decodeURIComponent(byIdMatch[1]).trim();
    if (!(adminAuth.mode === 'admin_bearer' && adminAuth.user.id === id)) {
      const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
      if (scopeErr) return scopeErr;
    }
    await ensureUsers2faColumns(env.DB);
    const row = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(id).first();
    return jsonResponse({ user: projectUserForCaller(row, adminAuth, wantsPublicFields) });
  }

  const byEmailMatch = url.pathname.match(/^\/api\/users\/by-email\/([^/]+)$/);
  if (byEmailMatch && request.method === 'GET') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
    if (scopeErr) return scopeErr;
    await ensureUsers2faColumns(env.DB);
    const email = decodeURIComponent(byEmailMatch[1]).trim().toLowerCase();
    const row = await env.DB.prepare(
      'SELECT * FROM users WHERE email IS NOT NULL AND LOWER(email) = LOWER(?) LIMIT 1'
    )
      .bind(email)
      .first();
    return jsonResponse({ user: projectUserForCaller(row, adminAuth, wantsPublicFields) });
  }

  const byUsernameMatch = url.pathname.match(/^\/api\/users\/by-username\/([^/]+)$/);
  if (byUsernameMatch && request.method === 'GET') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
    if (scopeErr) return scopeErr;
    await ensureUsers2faColumns(env.DB);
    const username = decodeURIComponent(byUsernameMatch[1]).trim().toLowerCase();
    const row = await env.DB.prepare(
      'SELECT * FROM users WHERE username = ? OR LOWER(username) = LOWER(?) LIMIT 1'
    )
      .bind(username, username)
      .first();
    return jsonResponse({ user: projectUserForCaller(row, adminAuth, wantsPublicFields) });
  }

  const byGoogleMatch = url.pathname.match(/^\/api\/users\/by-google\/([^/]+)$/);
  if (byGoogleMatch && request.method === 'GET') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
    if (scopeErr) return scopeErr;
    await ensureUsers2faColumns(env.DB);
    const googleSub = decodeURIComponent(byGoogleMatch[1]).trim();
    const row = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ? LIMIT 1')
      .bind(googleSub)
      .first();
    return jsonResponse({ user: projectUserForCaller(row, adminAuth, wantsPublicFields) });
  }

  // GET /api/users (supports optional backward-compatible ?limit=<1..500>&offset=<0..> pagination)
  if (request.method === 'GET' && url.pathname === '/api/users') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
    if (scopeErr) return scopeErr;
    await ensureUsers2faColumns(env.DB);
    const rawLimit = url.searchParams.get('limit');
    const rawOffset = url.searchParams.get('offset');
    const hasPagination = rawLimit !== null || rawOffset !== null;
    if (hasPagination) {
      const limit = Math.max(1, Math.min(500, Math.floor(Number(rawLimit) || 100)));
      const offset = Math.max(0, Math.floor(Number(rawOffset) || 0));
      const [countRow, pageRes] = await Promise.all([
        env.DB.prepare('SELECT COUNT(*) AS total FROM users').first<{ total?: number }>(),
        env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC LIMIT ? OFFSET ?')
          .bind(limit, offset)
          .all(),
      ]);
      const total = Number(countRow?.total ?? 0);
      const mapped = pageRes.results.map(mapUserRow);
      return jsonResponse({
        users: adminAuth.mode === 'admin_bearer' || wantsPublicFields ? mapped.map(toPublicUser) : mapped,
        total,
        limit,
        offset,
        hasMore: offset + mapped.length < total,
      });
    }
    const { results } = await env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all();
    const mapped = results.map(mapUserRow);
    return jsonResponse({
      users: adminAuth.mode === 'admin_bearer' || wantsPublicFields ? mapped.map(toPublicUser) : mapped,
      total: mapped.length,
    });
  }

  // POST /api/users
  if (request.method === 'POST' && url.pathname === '/api/users') {
    await ensureUsers2faColumns(env.DB);
    let u: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({ error: 'Invalid JSON body' }, 400);
      }
      u = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }
    const wantsAdminRole = u.role === 'admin' || u.adminScopes !== undefined;
    const scopeErr = requireWorkerAdminScope(adminAuth, wantsAdminRole ? 'owner' : 'support');
    if (scopeErr) return scopeErr;
    if (adminAuth.mode === 'admin_bearer') {
      if (u.role === 'teacher' || u.role === 'club_leader') {
        const classErr = requireWorkerAdminScope(adminAuth, ['owner', 'class_ops']);
        if (classErr) return classErr;
      }
      const setsPaidPlan =
        (u.planTier !== undefined && normalizePlanTier(u.planTier) !== 'free') ||
        Boolean(u.planExpiresAt) ||
        Boolean(u.clubName);
      if (setsPaidPlan) {
        const billingErr = requireWorkerAdminScope(adminAuth, 'billing_ops');
        if (billingErr) return billingErr;
      }
    }
    const recoveryHashesJson = Array.isArray(u.totpRecoveryHashes)
      ? JSON.stringify(u.totpRecoveryHashes)
      : null;
    const sanitizedScopes = sanitizeAdminScopes(u.adminScopes);
    const adminScopesJson =
      u.role === 'admin'
        ? sanitizedScopes !== null
          ? JSON.stringify(sanitizedScopes)
          : u.id === 'usr_admin'
            ? null
            : JSON.stringify(['support'])
        : null;
    await env.DB.prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, totp_enabled, totp_secret, totp_recovery_hashes, email, email_verified, google_sub, plan_tier, plan_expires_at, club_name, admin_scopes, created_at, updated_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        u.id,
        u.username,
        u.displayName,
        u.role,
        u.passwordHash,
        u.disabled ? 1 : 0,
        u.mustChangePassword ? 1 : 0,
        u.totpEnabled ? 1 : 0,
        u.totpSecret || null,
        recoveryHashesJson,
        u.email ? String(u.email).trim().toLowerCase() : null,
        u.emailVerified ? 1 : 0,
        u.googleSub ? String(u.googleSub).trim() : null,
        normalizePlanTier(u.planTier),
        u.planExpiresAt || null,
        u.clubName || null,
        adminScopesJson,
        u.createdAt,
        u.updatedAt,
        u.lastLoginAt || null
      )
      .run();
    return jsonResponse({ ok: true }, 201);
  }

  // GET / PATCH / DELETE /api/users/:id
  const userMatch = url.pathname.match(/^\/api\/users\/([^/]+)$/);
  if (userMatch && request.method === 'GET') {
    const id = decodeURIComponent(userMatch[1]);
    if (!(adminAuth.mode === 'admin_bearer' && adminAuth.user.id === id)) {
      const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
      if (scopeErr) return scopeErr;
    }
    await ensureUsers2faColumns(env.DB);
    const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    return jsonResponse({
      user: projectUserForCaller(row, adminAuth, wantsPublicFields),
    });
  }
  if (userMatch && request.method === 'PATCH') {
    await ensureUsers2faColumns(env.DB);
    const id = decodeURIComponent(userMatch[1]);
    let patch: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({ error: 'Invalid JSON body' }, 400);
      }
      patch = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }
    const existing = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    if (!existing) return jsonResponse({ error: 'User not found' }, 404);

    if (adminAuth.mode === 'admin_bearer') {
      const isSelf = adminAuth.user.id === id;
      const isOwnerCaller = requireWorkerAdminScope(adminAuth, 'owner') === null;
      const touchesAdminPrivilege =
        existing.role === 'admin' ||
        patch.role === 'admin' ||
        patch.adminScopes !== undefined;
      if (touchesAdminPrivilege && !(isSelf && patch.role === undefined && patch.adminScopes === undefined)) {
        const ownerErr = requireWorkerAdminScope(adminAuth, 'owner');
        if (ownerErr) return ownerErr;
      } else if (!isSelf) {
        const supportErr = requireWorkerAdminScope(adminAuth, 'support');
        if (supportErr) return supportErr;
      }

      const touchesPlanFields =
        patch.planTier !== undefined ||
        patch.planExpiresAt !== undefined ||
        patch.clubName !== undefined;
      const touchesSecurityFields =
        patch.totpEnabled !== undefined ||
        patch.totpSecret !== undefined ||
        patch.totpRecoveryHashes !== undefined ||
        patch.emailVerified !== undefined ||
        patch.googleSub !== undefined;
      const touchesEducatorRole =
        patch.role !== undefined &&
        patch.role !== existing.role &&
        (patch.role === 'teacher' ||
          patch.role === 'club_leader' ||
          existing.role === 'teacher' ||
          existing.role === 'club_leader');

      if (isSelf && !isOwnerCaller) {
        if (
          touchesPlanFields ||
          touchesSecurityFields ||
          patch.disabled !== undefined ||
          patch.email !== undefined ||
          patch.role !== undefined ||
          patch.adminScopes !== undefined
        ) {
          return jsonResponse(
            {
              error: 'Tài khoản quản trị giới hạn chỉ có thể tự sửa tên hiển thị hoặc mật khẩu của chính mình.',
              code: 'ADMIN_SCOPE_DENIED',
            },
            403
          );
        }
      } else {
        if (touchesPlanFields) {
          const billingErr = requireWorkerAdminScope(adminAuth, 'billing_ops');
          if (billingErr) return billingErr;
        }
        if (touchesEducatorRole) {
          const classErr = requireWorkerAdminScope(adminAuth, ['owner', 'class_ops']);
          if (classErr) return classErr;
        }
        if (touchesSecurityFields && !isOwnerCaller) {
          const ownerErr = requireWorkerAdminScope(adminAuth, 'owner');
          if (ownerErr) return ownerErr;
        }
      }
    }

    if (patch.role !== undefined && !isValidUserRole(patch.role)) {
      return jsonResponse({ error: 'Vai trò tài khoản không hợp lệ.' }, 400);
    }

    const nextRole = patch.role ?? existing.role;
    const isBeingPromotedToAdmin = existing.role !== 'admin' && nextRole === 'admin';
    const sanitizedPatchScopes =
      patch.adminScopes !== undefined ? sanitizeAdminScopes(patch.adminScopes) : undefined;
    // Security parity: newly promoted admin without explicit scopes MUST default to least-privilege
    // `['support']`, NEVER NULL (which resolves to legacy `owner`). Explicit `adminScopes: null`
    // cannot escalate a scoped admin to `owner`.
    let nextAdminScopesJson: string | null;
    if (nextRole !== 'admin') {
      nextAdminScopesJson = null;
    } else if (sanitizedPatchScopes !== undefined) {
      nextAdminScopesJson =
        sanitizedPatchScopes !== null
          ? JSON.stringify(sanitizedPatchScopes)
          : isBeingPromotedToAdmin
            ? JSON.stringify(['support'])
            : (existing.admin_scopes ? String(existing.admin_scopes) : JSON.stringify(['support']));
    } else if (isBeingPromotedToAdmin) {
      nextAdminScopesJson = JSON.stringify(['support']);
    } else {
      nextAdminScopesJson = existing.admin_scopes !== undefined && existing.admin_scopes !== null
        ? String(existing.admin_scopes)
        : null;
    }

    const nextDisabled =
      typeof patch.disabled === 'boolean' ? (patch.disabled ? 1 : 0) : Number(existing.disabled || 0);

    // Self-lockout & last-owner safeguards (parity with Next.js dbUpdateUser)
    if (adminAuth.mode === 'admin_bearer' && adminAuth.user.id === id) {
      if (nextDisabled === 1) {
        return jsonResponse({ error: 'Không thể tự khóa tài khoản đang đăng nhập.' }, 400);
      }
      if (nextRole !== 'admin') {
        return jsonResponse({ error: 'Không thể tự hạ quyền Admin của chính mình.' }, 400);
      }
    }

    const existingMapped = mapUserRow(existing);
    const wasActiveOwner =
      existingMapped.role === 'admin' && !existingMapped.disabled && isAdminOwner(existingMapped);
    const nextAdminScopesParsed = sanitizeAdminScopes(nextAdminScopesJson);
    const willBeActiveOwner =
      nextRole === 'admin' &&
      nextDisabled === 0 &&
      isAdminOwner({ role: 'admin', adminScopes: nextAdminScopesParsed });

    if (wasActiveOwner && !willBeActiveOwner) {
      const { results: adminRows } = await env.DB.prepare(
        "SELECT id, role, disabled, admin_scopes FROM users WHERE role = 'admin' AND disabled = 0"
      ).all();
      const remainingOwners = adminRows
        .filter((r) => String(r.id) !== id)
        .filter((r) => isAdminOwner(mapUserRow(r))).length;
      if (remainingOwners < 1) {
        return jsonResponse(
          { error: 'Hệ thống phải luôn giữ ít nhất 1 Chủ hệ thống (Owner) đang hoạt động.' },
          400
        );
      }
    }

    const isBeingDemotedFromAdmin = existing.role === 'admin' && nextRole !== 'admin';

    const next = {
      displayName: patch.displayName ?? existing.display_name,
      role: nextRole,
      passwordHash: patch.passwordHash ?? existing.password_hash,
      disabled: nextDisabled,
      mustChangePassword:
        typeof patch.mustChangePassword === 'boolean'
          ? patch.mustChangePassword
            ? 1
            : 0
          : existing.must_change_password,
      totpEnabled: isBeingDemotedFromAdmin
        ? 0
        : typeof patch.totpEnabled === 'boolean'
          ? patch.totpEnabled
            ? 1
            : 0
          : Number(existing.totp_enabled || 0),
      totpSecret: isBeingDemotedFromAdmin
        ? null
        : patch.totpSecret !== undefined
          ? patch.totpSecret
          : existing.totp_secret ?? null,
      totpRecoveryHashes: isBeingDemotedFromAdmin
        ? null
        : patch.totpRecoveryHashes !== undefined
          ? Array.isArray(patch.totpRecoveryHashes)
            ? JSON.stringify(patch.totpRecoveryHashes)
            : null
          : existing.totp_recovery_hashes ?? null,
      email:
        patch.email !== undefined
          ? patch.email
            ? String(patch.email).trim().toLowerCase()
            : null
          : existing.email ?? null,
      emailVerified:
        typeof patch.emailVerified === 'boolean'
          ? patch.emailVerified
            ? 1
            : 0
          : Number(existing.email_verified || 0),
      googleSub:
        patch.googleSub !== undefined
          ? patch.googleSub
            ? String(patch.googleSub).trim()
            : null
          : existing.google_sub ?? null,
      planTier:
        patch.planTier !== undefined
          ? normalizePlanTier(patch.planTier)
          : normalizePlanTier(existing.plan_tier),
      planExpiresAt:
        patch.planExpiresAt !== undefined ? patch.planExpiresAt : existing.plan_expires_at ?? null,
      clubName: patch.clubName !== undefined ? patch.clubName : existing.club_name ?? null,
      adminScopes: nextAdminScopesJson,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
      lastLoginAt: patch.lastLoginAt !== undefined ? patch.lastLoginAt : existing.last_login_at,
    };

    await env.DB.prepare(
      `UPDATE users
         SET display_name = ?, role = ?, password_hash = ?, disabled = ?, must_change_password = ?, totp_enabled = ?, totp_secret = ?, totp_recovery_hashes = ?, email = ?, email_verified = ?, google_sub = ?, plan_tier = ?, plan_expires_at = ?, club_name = ?, admin_scopes = ?, updated_at = ?, last_login_at = ?
       WHERE id = ?`
    )
      .bind(
        next.displayName,
        next.role,
        next.passwordHash,
        next.disabled,
        next.mustChangePassword,
        next.totpEnabled,
        next.totpSecret,
        next.totpRecoveryHashes,
        next.email,
        next.emailVerified,
        next.googleSub,
        next.planTier,
        next.planExpiresAt,
        next.clubName,
        next.adminScopes,
        next.updatedAt,
        next.lastLoginAt,
        id
      )
      .run();

    const updatedRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    const updatedUser = updatedRow ? mapUserRow(updatedRow) : null;
    // If an Admin logged in via Bearer token changed their own password, issue a fresh session token (capped at 24h for Admin)
    const refreshedSessionToken =
      adminAuth.mode === 'admin_bearer' &&
      adminAuth.user &&
      adminAuth.user.id === id &&
      typeof patch.passwordHash === 'string' &&
      updatedUser
        ? await createSessionToken(
            updatedUser,
            Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC),
            env,
            adminAuth.payload?.did
          )
        : undefined;

    return jsonResponse({
      ok: true,
      user: updatedUser
        ? adminAuth.mode === 'admin_bearer'
          ? toPublicUser(updatedUser)
          : updatedUser
        : null,
      ...(refreshedSessionToken ? { refreshedSessionToken } : {}),
    });
  }

  // POST /api/users/:id/anonymize — Anonymize PII while preserving accounting records (`orders`)
  const anonMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/anonymize$/);
  if (anonMatch && request.method === 'POST') {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'owner');
    if (scopeErr) return scopeErr;
    await ensureSchema(env.DB);
    const id = decodeURIComponent(anonMatch[1]);
    const targetRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    if (!targetRow) {
      return jsonResponse({ error: 'Không tìm thấy tài khoản.' }, 404);
    }
    const targetUser = mapUserRow(targetRow);
    const check = await checkCanAnonymizeUserD1(env.DB, targetUser);
    if (!check.allowed) {
      return jsonResponse({ ok: false, error: check.error }, 409);
    }
    const auditAction =
      adminAuth.mode === 'admin_bearer' ? 'admin_anonymize_user' : 'account_self_delete';
    const result = await anonymizeUserD1(env.DB, targetUser, auditAction);
    return jsonResponse({
      ok: true,
      anonymized: true,
      anonymizedUsername: result.anonymizedUsername,
      updatedAt: result.updatedAt,
    });
  }

  // DELETE /api/users/:id (non-destructive safety guard + atomic cleanup batch)
  if (userMatch && request.method === 'DELETE') {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'owner');
    if (scopeErr) return scopeErr;
    await ensureSchema(env.DB);
    await ensureSecurityStateTables(env.DB);
    await ensureAdminIdempotencyTable(env.DB);
    const id = decodeURIComponent(userMatch[1]);
    if (adminAuth.mode === 'admin_bearer' && adminAuth.user.id === id) {
      return jsonResponse({ error: 'Không thể tự xóa tài khoản đang đăng nhập.' }, 400);
    }
    const targetRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    const targetUser = targetRow ? mapUserRow(targetRow) : null;
    if (targetUser) {
      if (targetUser.role === 'admin' && !targetUser.disabled && isAdminOwner(targetUser)) {
        const { results: adminRows } = await env.DB.prepare(
          "SELECT id, role, disabled, admin_scopes FROM users WHERE role = 'admin' AND disabled = 0"
        ).all();
        const remainingOwners = adminRows
          .filter((r) => String(r.id) !== id)
          .filter((r) => isAdminOwner(mapUserRow(r))).length;
        if (remainingOwners < 1) {
          return jsonResponse(
            { error: 'Không thể xóa Chủ hệ thống (Owner) cuối cùng đang hoạt động.' },
            400
          );
        }
      }

      // P0 Non-destructive fail-closed safety guard:
      // Because `orders.user_id` and `chat_conversations.created_by` use ON DELETE CASCADE,
      // hard-deleting a user with commercial orders, owned classes, active class seats,
      // created class group chats, or abuse reports would destroy financial/classroom/evidence history.
      // Block hard-delete (409) until a formal retention/anonymization policy is approved.
      const [ordersRow, ownedClassesRow, activeSeatsRow, classGroupChatsRow, chatReportsRow] =
        await Promise.all([
          env.DB.prepare('SELECT COUNT(*) AS c FROM orders WHERE user_id = ?')
            .bind(id)
            .first<{ c?: number }>(),
          env.DB.prepare('SELECT COUNT(*) AS c FROM teacher_classes WHERE owner_user_id = ?')
            .bind(id)
            .first<{ c?: number }>(),
          env.DB.prepare(
            "SELECT COUNT(*) AS c FROM teacher_class_members WHERE user_id = ? AND status = 'active'"
          )
            .bind(id)
            .first<{ c?: number }>(),
          env.DB.prepare(
            "SELECT COUNT(*) AS c FROM chat_conversations WHERE created_by = ? AND kind = 'class_group'"
          )
            .bind(id)
            .first<{ c?: number }>(),
          env.DB.prepare(
            'SELECT COUNT(*) AS c FROM chat_reports WHERE reporter_id = ? OR reported_user_id = ?'
          )
            .bind(id, id)
            .first<{ c?: number }>(),
        ]);

      const protectedCounts = {
        orders: Number(ordersRow?.c ?? 0),
        ownedClasses: Number(ownedClassesRow?.c ?? 0),
        activeClassSeats: Number(activeSeatsRow?.c ?? 0),
        createdClassGroupChats: Number(classGroupChatsRow?.c ?? 0),
        chatReports: Number(chatReportsRow?.c ?? 0),
      };

      const reasons: string[] = [];
      if (protectedCounts.orders > 0) reasons.push(`${protectedCounts.orders} đơn hàng thanh toán`);
      if (protectedCounts.ownedClasses > 0) reasons.push(`${protectedCounts.ownedClasses} lớp học đang quản lý`);
      if (protectedCounts.activeClassSeats > 0) reasons.push(`${protectedCounts.activeClassSeats} ghế lớp học đang hoạt động`);
      if (protectedCounts.createdClassGroupChats > 0) reasons.push(`${protectedCounts.createdClassGroupChats} phòng chat nhóm lớp`);
      if (protectedCounts.chatReports > 0) reasons.push(`${protectedCounts.chatReports} hồ sơ báo cáo vi phạm Chat`);

      if (reasons.length > 0) {
        const actorName = adminAuth.mode === 'admin_bearer' ? adminAuth.user.username : 'admin';
        await writeAuditLogSafe(
          env.DB,
          actorName,
          'delete_user',
          targetUser.username,
          `[DENIED] Chặn xóa cứng tài khoản @${targetUser.username} để bảo toàn dữ liệu liên quan (${reasons.join(', ')}).`
        );
        return jsonResponse(
          {
            ok: false,
            code: 'USER_DELETE_PROTECTED_DATA',
            error: `Không thể xóa cứng tài khoản @${targetUser.username} vì còn gắn với ${reasons.join(', ')}. Hãy dùng chức năng "Tạm khóa tài khoản" để bảo toàn lịch sử đối soát và dữ liệu lớp học.`,
            protectedCounts,
          },
          409
        );
      }
    }

    const targetEmail = targetUser?.email ? targetUser.email.trim().toLowerCase() : '';
    const deleteStatements = [
      env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM user_devices WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM subscriptions WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM quota_counters WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM quota_turn_dedup WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM coupon_redemptions WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM used_totp_codes WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM ai_usage_logs WHERE user_id = ?').bind(id),
      env.DB.prepare("UPDATE question_feedback SET username = 'deleted', user_id = NULL WHERE user_id = ?").bind(id),
      env.DB.prepare('DELETE FROM teacher_class_members WHERE user_id = ?').bind(id),
      ...(targetEmail
        ? [
            env.DB.prepare('DELETE FROM email_otps WHERE LOWER(email) = LOWER(?)').bind(targetEmail),
            env.DB.prepare('DELETE FROM waitlist WHERE LOWER(email) = LOWER(?)').bind(targetEmail),
            env.DB.prepare(
              "UPDATE teacher_class_members SET display_name = 'Tài khoản đã xóa', email = '', username = 'deleted' WHERE LOWER(email) = LOWER(?)"
            ).bind(targetEmail),
          ]
        : []),
      env.DB.prepare('DELETE FROM admin_idempotency_keys WHERE actor_id = ?').bind(id),
      env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id),
    ];
    const results = await env.DB.batch<{ meta?: { changes?: number } }>(deleteStatements);
    const userDeleteRes = results[results.length - 1];
    const deleted = Number(userDeleteRes?.meta?.changes ?? 0) > 0;
    if (deleted) {
      const actorName = adminAuth.mode === 'admin_bearer' ? adminAuth.user.username : 'system';
      await writeAuditLogSafe(
        env.DB,
        actorName,
        'admin_delete_user',
        String(targetUser?.username || id),
        `Xóa cứng tài khoản ${String(targetUser?.username || id)} (${id})`
      );
    }
    return jsonResponse({ ok: true, deleted });
  }

  // GET / PUT / DELETE /api/progress/:userId
  const progMatch = url.pathname.match(/^\/api\/progress\/([^/]+)$/);
  if (progMatch) {
    const userId = decodeURIComponent(progMatch[1]);
    if (request.method === 'GET') {
      const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'sys_ops']);
      if (scopeErr) return scopeErr;
      const row = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
        .bind(userId)
        .first();
      return jsonResponse({ progress: row ? mapProgressRow(row) : null });
    }
    if (request.method === 'PUT') {
      const scopeErr = requireWorkerAdminScope(adminAuth, 'owner');
      if (scopeErr) return scopeErr;
      let p: Record<string, unknown>;
      try {
        const parsed = await request.json();
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return jsonResponse({ error: 'Invalid JSON body' }, 400);
        }
        p = parsed as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'Invalid JSON body' }, 400);
      }
      const maxProgressBytes = resolveMaxProgressBytes(env);
      const rawPayloadJson = typeof p.payloadJson === 'string' ? p.payloadJson : '';
      const computedBytes = Buffer.byteLength(rawPayloadJson, 'utf8');
      if (computedBytes > maxProgressBytes) {
        return jsonResponse(
          {
            error: `Dữ liệu tiến độ vượt quá giới hạn ${Math.round(maxProgressBytes / 1024)}KB.`,
            code: 'PAYLOAD_TOO_LARGE',
            payloadBytes: computedBytes,
            maxBytes: maxProgressBytes,
          },
          413
        );
      }
      const hasExpected =
        Object.prototype.hasOwnProperty.call(p, 'expectedUpdatedAt') &&
        p.expectedUpdatedAt !== undefined;
      if (
        hasExpected &&
        p.expectedUpdatedAt !== null &&
        typeof p.expectedUpdatedAt !== 'string'
      ) {
        return jsonResponse({ error: 'Tham số expectedUpdatedAt không hợp lệ.' }, 400);
      }
      const expectedUpdatedAt = hasExpected
        ? ((p.expectedUpdatedAt as string | null) ?? null)
        : undefined;
      const requestedMs =
        typeof p.updatedAt === 'string' && Number.isFinite(Date.parse(p.updatedAt))
          ? Date.parse(p.updatedAt)
          : Date.now();
      const prevMs =
        typeof expectedUpdatedAt === 'string' && Number.isFinite(Date.parse(expectedUpdatedAt))
          ? Date.parse(expectedUpdatedAt)
          : 0;
      const nextUpdatedAt = new Date(
        Math.max(requestedMs, prevMs > 0 ? prevMs + 1 : 0)
      ).toISOString();

      if (hasExpected) {
        const writeRes =
          expectedUpdatedAt === null
            ? await env.DB.prepare(
                `INSERT OR IGNORE INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
              )
                .bind(
                  userId,
                  p.payloadJson,
                  p.wordsCount || 0,
                  p.examsCount || 0,
                  p.lessonsCount || 0,
                  p.streakCount || 0,
                  p.payloadBytes || 0,
                  nextUpdatedAt
                )
                .run()
            : await env.DB.prepare(
                `UPDATE user_progress
                 SET payload_json = ?,
                     words_count = ?,
                     exams_count = ?,
                     lessons_count = ?,
                     streak_count = ?,
                     payload_bytes = ?,
                     updated_at = ?
                 WHERE user_id = ? AND updated_at = ?`
              )
                .bind(
                  p.payloadJson,
                  p.wordsCount || 0,
                  p.examsCount || 0,
                  p.lessonsCount || 0,
                  p.streakCount || 0,
                  p.payloadBytes || 0,
                  nextUpdatedAt,
                  userId,
                  expectedUpdatedAt
                )
                .run();

        if (Number(writeRes.meta?.changes ?? 0) !== 1) {
          const currentRow = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
            .bind(userId)
            .first();
          const currentProgress = currentRow ? mapProgressRow(currentRow) : null;
          let currentPayload: unknown = null;
          if (currentProgress?.payloadJson) {
            try {
              currentPayload = JSON.parse(currentProgress.payloadJson);
            } catch {
              currentPayload = null;
            }
          }
          return jsonResponse(
            {
              error: 'Dữ liệu trên máy chủ vừa được thiết bị khác cập nhật.',
              conflict: true,
              updatedAt: currentProgress?.updatedAt ?? null,
              payloadJson: currentProgress?.payloadJson ?? null,
              payload: currentPayload,
            },
            409
          );
        }
      } else {
        await env.DB.prepare(
          `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET
             payload_json = excluded.payload_json,
             words_count = excluded.words_count,
             exams_count = excluded.exams_count,
             lessons_count = excluded.lessons_count,
             streak_count = excluded.streak_count,
             payload_bytes = excluded.payload_bytes,
             updated_at = excluded.updated_at`
        )
          .bind(
            userId,
            p.payloadJson,
            p.wordsCount || 0,
            p.examsCount || 0,
            p.lessonsCount || 0,
            p.streakCount || 0,
            p.payloadBytes || 0,
            nextUpdatedAt
          )
          .run();
      }
      return jsonResponse({ ok: true, updatedAt: nextUpdatedAt });
    }
    if (request.method === 'DELETE') {
      const scopeErr = requireWorkerAdminScope(adminAuth, 'owner');
      if (scopeErr) return scopeErr;
      await env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(userId).run();
      return jsonResponse({ ok: true });
    }
  }

  // POST /api/audit
  if (request.method === 'POST' && url.pathname === '/api/audit') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ALL_ADMIN_SCOPES);
    if (scopeErr) return scopeErr;
    let a: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({ error: 'Invalid JSON body' }, 400);
      }
      a = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }
    // Prevent bearer caller from spoofing another Admin's actor username
    const actor =
      adminAuth.mode === 'admin_bearer'
        ? adminAuth.user.username
        : sanitizeAuditText(a.actor, 64) || 'system';
    await env.DB.prepare(
      `INSERT INTO audit_logs (id, actor, action, target, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(
        sanitizeAuditText(a.id, 64) || `log_${Date.now()}`,
        actor,
        sanitizeAuditText(a.action, 64) || 'admin_event',
        sanitizeAuditText(a.target, 96) || '-',
        sanitizeAuditText(a.detail, 460),
        a.createdAt || new Date().toISOString()
      )
      .run();
    return jsonResponse({ ok: true }, 201);
  }

  // GET /api/admin/overview
  if (request.method === 'GET' && url.pathname === '/api/admin/overview') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ALL_ADMIN_SCOPES);
    if (scopeErr) return scopeErr;
    await ensureUsers2faColumns(env.DB);
    const canSeeUsers =
      adminAuth.mode === 'secret' ||
      hasAdminScope(adminAuth.user, ['support', 'class_ops', 'billing_ops']);
    const canSeeAudit =
      adminAuth.mode === 'secret' ||
      hasAdminScope(adminAuth.user, ['sys_ops', 'support', 'owner']);
    const [usersRes, progRes, auditRes] = await Promise.all([
      canSeeUsers
        ? env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all()
        : Promise.resolve({ results: [] as Record<string, unknown>[] }),
      canSeeUsers
        ? env.DB.prepare(
            'SELECT user_id, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at FROM user_progress'
          ).all()
        : Promise.resolve({ results: [] as Record<string, unknown>[] }),
      canSeeAudit
        ? env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all()
        : Promise.resolve({ results: [] as Record<string, unknown>[] }),
    ]);
    const mappedOverviewUsers = usersRes.results.map(mapUserRow);
    return jsonResponse({
      users: !canSeeUsers
        ? []
        : adminAuth.mode === 'admin_bearer' || wantsPublicFields
          ? mappedOverviewUsers.map(toPublicUser)
          : mappedOverviewUsers,
      progress: !canSeeUsers
        ? []
        : progRes.results.map((r) => ({
            userId: String(r.user_id),
            payloadJson: '',
            wordsCount: Number(r.words_count) || 0,
            examsCount: Number(r.exams_count) || 0,
            lessonsCount: Number(r.lessons_count) || 0,
            streakCount: Number(r.streak_count) || 0,
            payloadBytes: Number(r.payload_bytes) || 0,
            updatedAt: String(r.updated_at),
          })),
      auditLogs: !canSeeAudit
        ? []
        : auditRes.results.map((r) => ({
            id: String(r.id),
            actor: String(r.actor),
            action: String(r.action),
            target: String(r.target),
            detail: String(r.detail),
            createdAt: String(r.created_at),
          })),
    });
  }

  // GET /api/admin/export-snapshot — Paginated learner/progress/devices/settings snapshot (SEC-04 / BE-06)
  if (request.method === 'GET' && url.pathname === '/api/admin/export-snapshot') {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'owner');
    if (scopeErr) return scopeErr;
    await ensureCommercialTables(env.DB);
    await ensureAppSettingsTable(env.DB);

    const rawLimit = url.searchParams.get('limit');
    const rawOffset = url.searchParams.get('offset');
    const parsedLimit = Number(rawLimit);
    const parsedOffset = Number(rawOffset);
    const limit =
      rawLimit !== null && Number.isFinite(parsedLimit) && parsedLimit >= 1
        ? Math.max(1, Math.min(200, Math.floor(parsedLimit)))
        : 100;
    const offset =
      rawOffset !== null && Number.isFinite(parsedOffset) && parsedOffset >= 0
        ? Math.floor(parsedOffset)
        : 0;

    const [countRow, usersRes, settingsRes, auditRes] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) AS total FROM users').first<{ total?: number }>(),
      env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC LIMIT ? OFFSET ?')
        .bind(limit, offset)
        .all(),
      env.DB.prepare('SELECT key, value_json, updated_at FROM app_settings').all(),
      env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all(),
    ]);

    const totalUsers = Number(countRow?.total ?? 0);
    const publicUsers = usersRes.results.map(mapUserRow).map(toPublicUser);
    const pageUserIds = publicUsers.map((u) => u.id);

    const progResults: Record<string, unknown>[] = [];
    const devResults: Record<string, unknown>[] = [];
    if (pageUserIds.length > 0) {
      // ARCH-010: Chunk IN(...) batches to <= 80 bound params (Cloudflare D1 hard limit is 100 params/statement)
      const CHUNK_SIZE = 80;
      for (let i = 0; i < pageUserIds.length; i += CHUNK_SIZE) {
        const chunk = pageUserIds.slice(i, i + CHUNK_SIZE);
        const placeholders = chunk.map(() => '?').join(', ');
        const [progRes, devicesRes] = await Promise.all([
          env.DB.prepare(`SELECT * FROM user_progress WHERE user_id IN (${placeholders})`)
            .bind(...chunk)
            .all(),
          env.DB.prepare(
            `SELECT * FROM user_devices WHERE revoked_at IS NULL AND user_id IN (${placeholders}) ORDER BY last_active_at DESC`
          )
            .bind(...chunk)
            .all(),
        ]);
        progResults.push(...progRes.results);
        devResults.push(...devicesRes.results);
      }
    }

    const progress = progResults.map(mapProgressRow);
    const devices = devResults.map(mapDeviceRow);
    const settings: Record<string, { value: unknown; updatedAt: string }> = {};
    for (const s of settingsRes.results) {
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(String(s.value_json || 'null'));
      } catch {
        parsed = null;
      }
      settings[String(s.key)] = { value: parsed, updatedAt: String(s.updated_at || '') };
    }

    return jsonResponse({
      ok: true,
      backupScope: 'learner_snapshot_not_full_dr',
      warning:
        'This snapshot covers users/progress/devices/settings only. For full DR backup including orders, subscriptions, classes, chat, and auth hashes, use wrangler d1 export and D1 Time Travel.',
      pagination: {
        limit,
        offset,
        totalUsers,
        hasMore: offset + publicUsers.length < totalUsers,
      },
      users: publicUsers,
      progress,
      devices,
      settings,
      auditLogs: auditRes.results.map((r) => ({
        id: String(r.id),
        actor: String(r.actor),
        action: String(r.action),
        target: String(r.target),
        detail: String(r.detail),
        createdAt: String(r.created_at),
      })),
    });
  }

  // GET / PUT /api/admin/settings/:key (Admin system settings, e.g. AI daily quota targets)
  const settingMatch = url.pathname.match(/^\/api\/admin\/settings\/([a-zA-Z0-9_.-]{1,64})$/);
  if (settingMatch) {
    await ensureAppSettingsTable(env.DB);
    const settingKey = decodeURIComponent(settingMatch[1]);
    if (request.method === 'GET') {
      const readScopes =
        settingKey === 'system_config_v1' || settingKey === 'system_config_history_v1'
          ? (['support', 'class_ops', 'content_ops', 'billing_ops', 'sys_ops', 'owner'] as const)
          : (['sys_ops', 'billing_ops'] as const);
      const scopeErr = requireWorkerAdminScope(adminAuth, readScopes);
      if (scopeErr) return scopeErr;
      const row = await env.DB.prepare('SELECT value_json, updated_at FROM app_settings WHERE key = ?')
        .bind(settingKey)
        .first<{ value_json?: string; updated_at?: string }>();
      let value: unknown = null;
      if (row?.value_json) {
        try {
          value = JSON.parse(String(row.value_json));
        } catch {
          value = null;
        }
      }
      return jsonResponse({ ok: true, key: settingKey, value, updatedAt: row?.updated_at || null });
    }
    if (request.method === 'PUT') {
      // Security (ADM-001): Direct admin_bearer writes to sensitive system config/history/cron keys
      // require Owner scope so sys_ops cannot bypass Next.js Owner-only Maintenance Mode & Rollback locks.
      const isOwnerOnlySettingKey =
        settingKey === 'system_config_v1' ||
        settingKey === 'system_config_history_v1' ||
        settingKey === 'cron_last_run';
      const scopeErr = requireWorkerAdminScope(
        adminAuth,
        adminAuth.mode === 'admin_bearer' && isOwnerOnlySettingKey ? 'owner' : 'sys_ops'
      );
      if (scopeErr) return scopeErr;
      const body = (await request.json().catch(() => null)) as { value?: unknown } | null;
      if (!body || body.value === undefined) {
        return jsonResponse({ error: 'Missing setting value' }, 400);
      }
      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO app_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = excluded.updated_at`
      )
        .bind(settingKey, JSON.stringify(body.value), now)
        .run();
      return jsonResponse({ ok: true, key: settingKey, updatedAt: now });
    }
  }

  // GET /api/admin/audit-logs — Searchable, filterable, paginated Admin Audit Logs
  if (request.method === 'GET' && url.pathname === '/api/admin/audit-logs') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['sys_ops', 'support', 'owner']);
    if (scopeErr) return scopeErr;

    const rawLimit = Number(url.searchParams.get('limit') || '50');
    const rawOffset = Number(url.searchParams.get('offset') || '0');
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 50;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 120);
    const actor = String(url.searchParams.get('actor') || '').trim().toLowerCase().slice(0, 80);
    const action = String(url.searchParams.get('action') || '').trim().toLowerCase().slice(0, 80);
    const resultFilter = String(url.searchParams.get('result') || '').trim().toLowerCase();

    const where: string[] = [];
    const bindings: unknown[] = [];
    if (q) {
      const pattern = `%${q}%`;
      where.push('(LOWER(actor) LIKE ? OR LOWER(action) LIKE ? OR LOWER(target) LIKE ? OR LOWER(detail) LIKE ?)');
      bindings.push(pattern, pattern, pattern, pattern);
    }
    if (actor) {
      where.push('LOWER(actor) = ?');
      bindings.push(actor);
    }
    if (action) {
      where.push('LOWER(action) = ?');
      bindings.push(action);
    }
    if (resultFilter === 'ok') {
      where.push("LOWER(detail) LIKE '[ok]%'");
    } else if (resultFilter === 'denied') {
      where.push("(LOWER(detail) LIKE '[denied]%' OR LOWER(action) = 'admin_scope_denied')");
    } else if (resultFilter === 'failed') {
      where.push("LOWER(detail) LIKE '[failed]%'");
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const countRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM audit_logs ${whereSql}`)
      .bind(...bindings)
      .first<{ c?: number }>();
    const total = Number(countRow?.c || 0);

    const rowsRes = await env.DB.prepare(
      `SELECT id, created_at AS at, actor, action, target, detail
       FROM audit_logs ${whereSql}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
      .bind(...bindings, limit, offset)
      .all<Record<string, unknown>>();

    const logs = (rowsRes.results || []).map((r) => ({
      id: String(r.id || ''),
      at: String(r.at || ''),
      actor: String(r.actor || ''),
      action: String(r.action || ''),
      target: String(r.target || ''),
      detail: String(r.detail || ''),
    }));

    return jsonResponse({
      ok: true,
      logs,
      total,
      limit,
      offset,
      hasMore: offset + logs.length < total,
    });
  }

  // GET /api/admin/internal-health — Deep Worker diagnostics (D1 ping, R2 binding, PayOS, Resend, Cron heartbeat)
  if (request.method === 'GET' && url.pathname === '/api/admin/internal-health') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['sys_ops', 'owner']);
    if (scopeErr) return scopeErr;
    const t0 = Date.now();
    let d1Ok = false;
    let lastCronRun: unknown = null;
    try {
      const ping = await env.DB.prepare('SELECT 1 AS ok').first<{ ok?: number }>();
      d1Ok = Number(ping?.ok) === 1;
      await ensureAppSettingsTable(env.DB);
      const cronRow = await env.DB.prepare(
        "SELECT value_json, updated_at FROM app_settings WHERE key = 'cron_last_run'"
      ).first<{ value_json?: string; updated_at?: string }>();
      if (cronRow?.value_json) {
        try {
          lastCronRun = JSON.parse(String(cronRow.value_json));
        } catch {
          lastCronRun = { updatedAt: cronRow.updated_at || null };
        }
      }
    } catch {
      d1Ok = false;
    }
    return jsonResponse({
      ok: d1Ok,
      d1Ok,
      d1LatencyMs: Date.now() - t0,
      privateR2Bound: Boolean(env.EXAM_ASSETS),
      payosConfigured: Boolean(env.PAYOS_CLIENT_ID && env.PAYOS_API_KEY && env.PAYOS_CHECKSUM_KEY),
      resendConfigured: Boolean(String(env.RESEND_API_KEY || '').trim()),
      testSkuEnabled: String(env.WORDNEST_ENABLE_2K_TEST_SKU || '').trim() === '1',
      lastCronRun,
    });
  }

  // POST /api/admin/idempotency/claim — Atomic D1 distributed idempotency claim for multi-instance Web
  if (request.method === 'POST' && url.pathname === '/api/admin/idempotency/claim') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ALL_ADMIN_SCOPES);
    if (scopeErr) return scopeErr;
    await ensureAdminIdempotencyTable(env.DB);
    const body = (await request.json().catch(() => null)) as {
      compositeKey?: string;
      actorId?: string;
      scope?: string;
      ttlMs?: number;
    } | null;
    const compositeKey = String(body?.compositeKey || '').trim().slice(0, 240);
    const requestedActorId = String(body?.actorId || '').trim().slice(0, 80);
    const actorId =
      adminAuth.mode === 'admin_bearer' ? adminAuth.user.id : requestedActorId;
    const scope = String(body?.scope || '').trim().slice(0, 120);
    const ttlMs = Math.max(10_000, Math.min(10 * 60_000, Number(body?.ttlMs) || 120_000));
    if (!compositeKey || !actorId || !scope) {
      return jsonResponse({ error: 'Invalid idempotency claim payload' }, 400);
    }
    if (
      adminAuth.mode === 'admin_bearer' &&
      !compositeKey.startsWith(`${adminAuth.user.id}::`)
    ) {
      return jsonResponse(
        { error: 'Không được phép thao tác khóa idempotency của quản trị viên khác.', code: 'ADMIN_SCOPE_DENIED' },
        403
      );
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + ttlMs).toISOString();

    const batchRes = await env.DB.batch<{ meta?: { changes?: number } }>([
      env.DB.prepare('DELETE FROM admin_idempotency_keys WHERE composite_key = ? AND expires_at <= ?').bind(
        compositeKey,
        nowIso
      ),
      env.DB.prepare(
        `INSERT OR IGNORE INTO admin_idempotency_keys
           (composite_key, actor_id, scope, state, status_code, body_json, expires_at, created_at, updated_at)
         VALUES (?, ?, ?, 'in_flight', NULL, NULL, ?, ?, ?)`
      ).bind(compositeKey, actorId, scope, expiresAt, nowIso, nowIso),
    ]);
    const insertRes = batchRes[1];

    if (Number(insertRes.meta?.changes ?? 0) === 1) {
      return jsonResponse({ kind: 'proceed' });
    }

    const existing = await env.DB.prepare(
      'SELECT state, status_code, body_json FROM admin_idempotency_keys WHERE composite_key = ?'
    )
      .bind(compositeKey)
      .first<{ state?: string; status_code?: number | null; body_json?: string | null }>();

    if (!existing || existing.state === 'in_flight') {
      return jsonResponse({ kind: 'in_flight' });
    }
    let parsedBody: unknown = { ok: true, idempotentReplay: true };
    if (existing.body_json) {
      try {
        parsedBody = JSON.parse(String(existing.body_json));
      } catch {
        parsedBody = { ok: true, idempotentReplay: true };
      }
    }
    return jsonResponse({
      kind: 'replay',
      statusCode: Number(existing.status_code) || 200,
      body: parsedBody,
    });
  }

  // POST /api/admin/idempotency/release — Complete or release a claimed D1 idempotency key
  if (request.method === 'POST' && url.pathname === '/api/admin/idempotency/release') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ALL_ADMIN_SCOPES);
    if (scopeErr) return scopeErr;
    await ensureAdminIdempotencyTable(env.DB);
    const body = (await request.json().catch(() => null)) as {
      compositeKey?: string;
      ok?: boolean;
      statusCode?: number;
      body?: unknown;
      ttlMs?: number;
    } | null;
    const compositeKey = String(body?.compositeKey || '').trim().slice(0, 240);
    if (!compositeKey) {
      return jsonResponse({ error: 'Missing compositeKey' }, 400);
    }
    if (
      adminAuth.mode === 'admin_bearer' &&
      !compositeKey.startsWith(`${adminAuth.user.id}::`)
    ) {
      return jsonResponse(
        { error: 'Không được phép giải phóng khóa idempotency của quản trị viên khác.', code: 'ADMIN_SCOPE_DENIED' },
        403
      );
    }
    if (body?.ok) {
      const ttlMs = Math.max(10_000, Math.min(10 * 60_000, Number(body?.ttlMs) || 120_000));
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const expiresAt = new Date(nowMs + ttlMs).toISOString();
      const serialized = JSON.stringify(body.body ?? { ok: true, idempotentReplay: true }).slice(0, 32_768);
      await env.DB.prepare(
        `UPDATE admin_idempotency_keys
            SET state = 'completed', status_code = ?, body_json = ?, expires_at = ?, updated_at = ?
          WHERE composite_key = ?`
      )
        .bind(Number(body.statusCode) || 200, serialized, expiresAt, nowIso, compositeKey)
        .run();
    } else {
      await env.DB.prepare('DELETE FROM admin_idempotency_keys WHERE composite_key = ?')
        .bind(compositeKey)
        .run();
    }
    return jsonResponse({ ok: true });
  }

  // POST / DELETE /api/admin/totp/consume — Durable multi-instance TOTP replay guard using existing `used_totp_codes` table
  if (url.pathname === '/api/admin/totp/consume' && (request.method === 'POST' || request.method === 'DELETE')) {
    const scopeErr = requireWorkerAdminScope(adminAuth, ALL_ADMIN_SCOPES);
    if (scopeErr) return scopeErr;
    const body = (await request.json().catch(() => null)) as {
      userId?: string;
      step?: number;
    } | null;
    const userId = String(body?.userId || url.searchParams.get('userId') || '').trim().slice(0, 120);
    if (!userId) {
      return jsonResponse({ error: 'Missing userId' }, 400);
    }
    if (adminAuth.mode === 'admin_bearer' && adminAuth.user.id !== userId) {
      return jsonResponse(
        {
          error: 'Không được phép thao tác trạng thái 2FA của quản trị viên khác.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        403
      );
    }
    if (request.method === 'DELETE') {
      await clearTotpReplayD1(env.DB, userId);
      return jsonResponse({ ok: true });
    }
    const step = Number(body?.step);
    if (!Number.isInteger(step) || step < 0) {
      return jsonResponse({ error: 'Invalid TOTP step' }, 400);
    }
    const consumed = await consumeTotpStepD1(env.DB, userId, step);
    return jsonResponse({
      ok: consumed.ok,
      replayed: Boolean(consumed.replayed),
    });
  }

  // POST /api/security/rate-limit — Distributed D1 rate-limiting primitive for multi-instance Vercel Web (SEC-02)
  if (request.method === 'POST' && url.pathname === '/api/security/rate-limit') {
    if (adminAuth.mode !== 'secret') {
      return jsonResponse(
        {
          error: 'Endpoint giới hạn tần suất nội bộ chỉ chấp nhận xác thực X-WordNest-Worker-Secret.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        403
      );
    }
    const body = (await request.json().catch(() => null)) as {
      action?: string;
      scope?: string;
      key?: string;
      limit?: number;
      windowSec?: number;
    } | null;
    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    const scope = typeof body?.scope === 'string' ? body.scope.trim().slice(0, 48) : '';
    const key = typeof body?.key === 'string' ? body.key.trim().slice(0, 160) : '';
    if (!scope || !key || (action !== 'check' && action !== 'record' && action !== 'clear')) {
      return jsonResponse(
        { error: 'Invalid rate-limit request payload (action, scope, key required).' },
        400
      );
    }
    const rateKey = `dist::${scope}::${key}`;
    const limit = Math.max(1, Math.min(10_000, Math.floor(Number(body?.limit) || 12)));
    const windowSec = Math.max(1, Math.min(86_400, Math.floor(Number(body?.windowSec) || 300)));

    if (action === 'check') {
      const check = await checkRateLimitPersistent(env.DB, rateKey, limit);
      return jsonResponse({
        ok: true,
        allowed: check.allowed,
        ...(check.retryAfterSec ? { retryAfterSec: check.retryAfterSec } : {}),
      });
    }
    if (action === 'record') {
      await recordRateFailurePersistent(env.DB, rateKey, windowSec * 1000);
      return jsonResponse({ ok: true });
    }
    await clearRateLimitPersistent(env.DB, rateKey);
    return jsonResponse({ ok: true });
  }

  return null;
}
