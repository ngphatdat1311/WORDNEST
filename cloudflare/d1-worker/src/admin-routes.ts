import {
  ALL_ADMIN_SCOPES,
  hasAdminScope,
  sanitizeAdminScopes,
  sanitizeAuditText,
} from '../../../src/lib/admin-rbac.ts';
import {
  normalizePlanTier,
  SESSION_REMEMBER_TTL_SEC,
} from '../../../src/lib/shared-auth-core.ts';
import {
  createSessionToken,
  jsonResponse,
  mapDeviceRow,
  mapProgressRow,
  mapUserRow,
  requireWorkerAdminScope,
  toPublicUser,
} from './helpers.ts';
import {
  ensureAdminIdempotencyTable,
  ensureAppSettingsTable,
  ensureCommercialTables,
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
      row = await env.DB.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1')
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
    const row = await env.DB.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1')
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

  // GET /api/users
  if (request.method === 'GET' && url.pathname === '/api/users') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['support', 'class_ops', 'billing_ops']);
    if (scopeErr) return scopeErr;
    await ensureUsers2faColumns(env.DB);
    const { results } = await env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all();
    const mapped = results.map(mapUserRow);
    return jsonResponse({
      users: adminAuth.mode === 'admin_bearer' || wantsPublicFields ? mapped.map(toPublicUser) : mapped,
    });
  }

  // POST /api/users
  if (request.method === 'POST' && url.pathname === '/api/users') {
    await ensureUsers2faColumns(env.DB);
    const u = (await request.json()) as Record<string, unknown>;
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
    const patch = (await request.json()) as Record<string, unknown>;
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

    const nextRole = patch.role ?? existing.role;
    const sanitizedPatchScopes =
      patch.adminScopes !== undefined ? sanitizeAdminScopes(patch.adminScopes) : undefined;
    const nextAdminScopesJson =
      nextRole !== 'admin'
        ? null
        : sanitizedPatchScopes !== undefined
          ? sanitizedPatchScopes !== null
            ? JSON.stringify(sanitizedPatchScopes)
            : null
          : existing.admin_scopes ?? null;

    const next = {
      displayName: patch.displayName ?? existing.display_name,
      role: nextRole,
      passwordHash: patch.passwordHash ?? existing.password_hash,
      disabled: typeof patch.disabled === 'boolean' ? (patch.disabled ? 1 : 0) : existing.disabled,
      mustChangePassword:
        typeof patch.mustChangePassword === 'boolean'
          ? patch.mustChangePassword
            ? 1
            : 0
          : existing.must_change_password,
      totpEnabled:
        typeof patch.totpEnabled === 'boolean'
          ? patch.totpEnabled
            ? 1
            : 0
          : Number(existing.totp_enabled || 0),
      totpSecret: patch.totpSecret !== undefined ? patch.totpSecret : existing.totp_secret ?? null,
      totpRecoveryHashes:
        patch.totpRecoveryHashes !== undefined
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
    // If an Admin logged in via Bearer token changed their own password, issue a fresh session token
    const refreshedSessionToken =
      adminAuth.mode === 'admin_bearer' &&
      adminAuth.user &&
      adminAuth.user.id === id &&
      typeof patch.passwordHash === 'string' &&
      updatedUser
        ? await createSessionToken(updatedUser, SESSION_REMEMBER_TTL_SEC, env, adminAuth.payload?.did)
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

  // DELETE /api/users/:id (atomic batch across user & tenant-scoped tables)
  if (userMatch && request.method === 'DELETE') {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'owner');
    if (scopeErr) return scopeErr;
    await ensureCommercialTables(env.DB);
    const id = decodeURIComponent(userMatch[1]);
    const results = await env.DB.batch<{ meta?: { changes?: number } }>([
      env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM user_devices WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM subscriptions WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM quota_counters WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM quota_turn_dedup WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM coupon_redemptions WHERE user_id = ?').bind(id),
      env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id),
    ]);
    const userDeleteRes = results[results.length - 1];
    const deleted = Number(userDeleteRes?.meta?.changes ?? 0) > 0;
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
      const p = (await request.json()) as Record<string, unknown>;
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
    const a = (await request.json()) as Record<string, unknown>;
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
    const [usersRes, progRes, auditRes] = await Promise.all([
      env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all(),
      env.DB.prepare(
        'SELECT user_id, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at FROM user_progress'
      ).all(),
      env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all(),
    ]);
    const mappedOverviewUsers = usersRes.results.map(mapUserRow);
    const canSeeUsers =
      adminAuth.mode === 'secret' ||
      hasAdminScope(adminAuth.user, ['support', 'class_ops', 'billing_ops']);
    const canSeeAudit =
      adminAuth.mode === 'secret' ||
      hasAdminScope(adminAuth.user, ['sys_ops', 'support', 'owner']);
    return jsonResponse({
      users: !canSeeUsers
        ? []
        : adminAuth.mode === 'admin_bearer' || wantsPublicFields
          ? mappedOverviewUsers.map(toPublicUser)
          : mappedOverviewUsers,
      progress: progRes.results.map((r) => ({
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

  // GET /api/admin/export-snapshot — Single-request batch export (eliminates N+1 HTTP/D1 queries for T9-05)
  if (request.method === 'GET' && url.pathname === '/api/admin/export-snapshot') {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'owner');
    if (scopeErr) return scopeErr;
    await ensureCommercialTables(env.DB);
    await ensureAppSettingsTable(env.DB);
    const [usersRes, progRes, devicesRes, settingsRes, auditRes] = await Promise.all([
      env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all(),
      env.DB.prepare('SELECT * FROM user_progress').all(),
      env.DB.prepare(
        'SELECT * FROM user_devices WHERE revoked_at IS NULL ORDER BY last_active_at DESC'
      ).all(),
      env.DB.prepare('SELECT key, value_json, updated_at FROM app_settings').all(),
      env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all(),
    ]);

    const publicUsers = usersRes.results.map(mapUserRow).map(toPublicUser);
    const progress = progRes.results.map(mapProgressRow);
    const devices = devicesRes.results.map(mapDeviceRow);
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
      const scopeErr = requireWorkerAdminScope(adminAuth, ['sys_ops', 'billing_ops']);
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
      const scopeErr = requireWorkerAdminScope(adminAuth, 'sys_ops');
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
    const actorId = String(body?.actorId || '').trim().slice(0, 80);
    const scope = String(body?.scope || '').trim().slice(0, 120);
    const ttlMs = Math.max(10_000, Math.min(10 * 60_000, Number(body?.ttlMs) || 120_000));
    if (!compositeKey || !actorId || !scope) {
      return jsonResponse({ error: 'Invalid idempotency claim payload' }, 400);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + ttlMs).toISOString();

    await env.DB.prepare('DELETE FROM admin_idempotency_keys WHERE composite_key = ? AND expires_at <= ?')
      .bind(compositeKey, nowIso)
      .run();

    const insertRes = await env.DB.prepare(
      `INSERT OR IGNORE INTO admin_idempotency_keys
         (composite_key, actor_id, scope, state, status_code, body_json, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, 'in_flight', NULL, NULL, ?, ?, ?)`
    )
      .bind(compositeKey, actorId, scope, expiresAt, nowIso, nowIso)
      .run();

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

  return null;
}
