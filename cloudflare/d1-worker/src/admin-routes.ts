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
  toPublicUser,
} from './helpers.ts';
import {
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
    await ensureUsers2faColumns(env.DB);
    const id = decodeURIComponent(byIdMatch[1]).trim();
    const row = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(id).first();
    return jsonResponse({ user: projectUserForCaller(row, adminAuth, wantsPublicFields) });
  }

  const byEmailMatch = url.pathname.match(/^\/api\/users\/by-email\/([^/]+)$/);
  if (byEmailMatch && request.method === 'GET') {
    await ensureUsers2faColumns(env.DB);
    const email = decodeURIComponent(byEmailMatch[1]).trim().toLowerCase();
    const row = await env.DB.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1')
      .bind(email)
      .first();
    return jsonResponse({ user: projectUserForCaller(row, adminAuth, wantsPublicFields) });
  }

  const byUsernameMatch = url.pathname.match(/^\/api\/users\/by-username\/([^/]+)$/);
  if (byUsernameMatch && request.method === 'GET') {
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
    await ensureUsers2faColumns(env.DB);
    const googleSub = decodeURIComponent(byGoogleMatch[1]).trim();
    const row = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ? LIMIT 1')
      .bind(googleSub)
      .first();
    return jsonResponse({ user: projectUserForCaller(row, adminAuth, wantsPublicFields) });
  }

  // GET /api/users
  if (request.method === 'GET' && url.pathname === '/api/users') {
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
    const recoveryHashesJson = Array.isArray(u.totpRecoveryHashes)
      ? JSON.stringify(u.totpRecoveryHashes)
      : null;
    await env.DB.prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, totp_enabled, totp_secret, totp_recovery_hashes, email, email_verified, google_sub, plan_tier, plan_expires_at, club_name, created_at, updated_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
    await ensureUsers2faColumns(env.DB);
    const id = decodeURIComponent(userMatch[1]);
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

    const next = {
      displayName: patch.displayName ?? existing.display_name,
      role: patch.role ?? existing.role,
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
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
      lastLoginAt: patch.lastLoginAt !== undefined ? patch.lastLoginAt : existing.last_login_at,
    };

    await env.DB.prepare(
      `UPDATE users
         SET display_name = ?, role = ?, password_hash = ?, disabled = ?, must_change_password = ?, totp_enabled = ?, totp_secret = ?, totp_recovery_hashes = ?, email = ?, email_verified = ?, google_sub = ?, plan_tier = ?, plan_expires_at = ?, club_name = ?, updated_at = ?, last_login_at = ?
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
      const row = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
        .bind(userId)
        .first();
      return jsonResponse({ progress: row ? mapProgressRow(row) : null });
    }
    if (request.method === 'PUT') {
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
      await env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(userId).run();
      return jsonResponse({ ok: true });
    }
  }

  // POST /api/audit
  if (request.method === 'POST' && url.pathname === '/api/audit') {
    const a = (await request.json()) as Record<string, unknown>;
    await env.DB.prepare(
      `INSERT INTO audit_logs (id, actor, action, target, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(a.id, a.actor, a.action, a.target, a.detail, a.createdAt || new Date().toISOString())
      .run();
    return jsonResponse({ ok: true }, 201);
  }

  // GET /api/admin/overview
  if (request.method === 'GET' && url.pathname === '/api/admin/overview') {
    await ensureUsers2faColumns(env.DB);
    const [usersRes, progRes, auditRes] = await Promise.all([
      env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all(),
      env.DB.prepare(
        'SELECT user_id, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at FROM user_progress'
      ).all(),
      env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all(),
    ]);
    const mappedOverviewUsers = usersRes.results.map(mapUserRow);
    return jsonResponse({
      users:
        adminAuth.mode === 'admin_bearer' || wantsPublicFields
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

  // GET /api/admin/export-snapshot — Single-request batch export (eliminates N+1 HTTP/D1 queries for T9-05)
  if (request.method === 'GET' && url.pathname === '/api/admin/export-snapshot') {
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

  return null;
}
