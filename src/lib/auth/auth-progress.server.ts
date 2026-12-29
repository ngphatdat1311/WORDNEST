import crypto from 'node:crypto';
import { formatAdminAuditDetail, sanitizeAuditText } from '../admin-rbac.ts';
import { toPublicUser } from './auth-crypto.server.ts';
import {
  appendLocalAudit,
  callD1Worker,
  cloudGatewayGetProgress,
  cloudGatewaySaveProgress,
  ensureD1Seeded,
  getD1EndpointUrl,
  getStorageMode,
  isCloudGatewayMode,
  readLocalDb,
  summarizeProgressPayload,
  withLocalDbLock,
  writeLocalDb,
} from './auth-storage.server.ts';
import {
  ProgressConflictError,
  type AuditLogEntry,
  type AuthUserRecord,
  type PublicAuthUser,
  type StorageBackendMode,
  type UserProgressRecord,
} from './auth-types.ts';

async function postD1AuditLog(
  actor: string,
  action: string,
  target: string,
  detail: string,
  createdAt: string
) {
  await callD1Worker('/api/audit', {
    method: 'POST',
    body: JSON.stringify({
      id: `log_${crypto.randomBytes(6).toString('hex')}`,
      actor: sanitizeAuditText(actor, 64),
      action: sanitizeAuditText(action, 64),
      target: sanitizeAuditText(target, 96),
      detail: sanitizeAuditText(detail, 460),
      createdAt,
    }),
  }).catch(() => {});
}

/**
 * Unified server-side audit logger for sensitive Admin operations.
 * Sanitizes secrets/tokens automatically and works transparently on both
 * Cloudflare D1 and Local File DB. Non-fatal on storage error so logging never crashes callers.
 */
export async function dbRecordAuditEvent(params: {
  actor: string;
  action: string;
  target: string;
  detail: string;
}): Promise<void> {
  const createdAt = new Date().toISOString();
  const safeActor = sanitizeAuditText(params.actor, 64) || 'system';
  const safeAction = sanitizeAuditText(params.action, 64) || 'admin_event';
  const safeTarget = sanitizeAuditText(params.target, 96) || '-';
  const safeDetail = sanitizeAuditText(params.detail, 460);

  try {
    if (getStorageMode() === 'cloudflare_d1') {
      await postD1AuditLog(safeActor, safeAction, safeTarget, safeDetail, createdAt);
      return;
    }
    await withLocalDbLock(async () => {
      const db = await readLocalDb();
      appendLocalAudit(db, safeActor, safeAction, safeTarget, safeDetail);
      await writeLocalDb(db);
    });
  } catch {
    // Non-fatal audit write
  }
}

export async function dbGetUserProgress(
  userId: string,
  opts?: { isAdminRead?: boolean; bearerToken?: string }
): Promise<UserProgressRecord | null> {
  if (getStorageMode() === 'cloudflare_d1') {
    if (isCloudGatewayMode() && !opts?.isAdminRead) {
      return cloudGatewayGetProgress(opts?.bearerToken);
    }
    await ensureD1Seeded();
    const res = await callD1Worker<{ progress: UserProgressRecord | null }>(
      `/api/progress/${encodeURIComponent(userId)}`,
      { method: 'GET' },
      { bearerToken: opts?.bearerToken }
    );
    return res.progress || null;
  }
  const db = await readLocalDb();
  return db.progress[userId] || null;
}

export async function dbSaveUserProgress(params: {
  userId: string;
  payload: unknown;
  actor?: string;
  isAdminEdit?: boolean;
  reason?: string;
  bearerToken?: string;
  expectedUpdatedAt?: string | null;
}): Promise<UserProgressRecord> {
  if (params.expectedUpdatedAt === undefined && !params.isAdminEdit) {
    // MR-07: Keep backward-compatibility for legacy callers while logging a soft warning
    // when CAS optimistic concurrency (`expectedUpdatedAt`) is omitted.
    console.warn(
      `[WordNest Progress CAS] Non-CAS write for userId=${params.userId} (expectedUpdatedAt omitted); prefer conflict-free CAS sync.`
    );
  }
  const summary = summarizeProgressPayload(params.payload);
  const expectedPrevMs =
    typeof params.expectedUpdatedAt === 'string' &&
    Number.isFinite(Date.parse(params.expectedUpdatedAt))
      ? Date.parse(params.expectedUpdatedAt)
      : 0;
  const now = new Date(
    Math.max(Date.now(), expectedPrevMs > 0 ? expectedPrevMs + 1 : 0)
  ).toISOString();
  const record: UserProgressRecord = {
    userId: params.userId,
    ...summary,
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    if (isCloudGatewayMode() && !params.isAdminEdit) {
      return cloudGatewaySaveProgress(
        params.payload,
        params.bearerToken,
        params.expectedUpdatedAt
      );
    }
    const d1Body =
      params.expectedUpdatedAt !== undefined
        ? { ...record, expectedUpdatedAt: params.expectedUpdatedAt }
        : record;
    const d1Res = await callD1Worker<{ ok?: boolean; updatedAt?: string }>(
      `/api/progress/${encodeURIComponent(params.userId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(d1Body),
      },
      { bearerToken: params.bearerToken }
    );
    const savedRecord: UserProgressRecord = {
      ...record,
      updatedAt: typeof d1Res.updatedAt === 'string' ? d1Res.updatedAt : record.updatedAt,
    };
    if (params.isAdminEdit && params.actor) {
      await postD1AuditLog(
        params.actor,
        'admin_edit_data',
        params.userId,
        formatAdminAuditDetail({
          result: 'ok',
          summary: `Admin cập nhật DB tiến độ (${summary.wordsCount} từ, ${summary.examsCount} bài thi).`,
          reason: params.reason,
        }),
        savedRecord.updatedAt
      );
    }
    return savedRecord;
  }

  return withLocalDbLock(async () => {
    const db = await readLocalDb();
    const existing = db.progress[params.userId] || null;
    if (params.expectedUpdatedAt !== undefined) {
      const currentUpdatedAt = existing?.updatedAt ?? null;
      if (currentUpdatedAt !== params.expectedUpdatedAt) {
        throw new ProgressConflictError({
          currentUpdatedAt,
          currentPayloadJson: existing?.payloadJson ?? null,
        });
      }
    }
    const existingMs =
      existing?.updatedAt && Number.isFinite(Date.parse(existing.updatedAt))
        ? Date.parse(existing.updatedAt)
        : 0;
    const finalUpdatedAt = new Date(
      Math.max(Date.parse(now), existingMs > 0 ? existingMs + 1 : 0)
    ).toISOString();
    const finalRecord: UserProgressRecord = {
      ...record,
      updatedAt: finalUpdatedAt,
    };
    db.progress[params.userId] = finalRecord;
    if (params.isAdminEdit && params.actor) {
      const targetUser = db.users.find((u) => u.id === params.userId)?.username || params.userId;
      appendLocalAudit(
        db,
        params.actor,
        'admin_edit_data',
        targetUser,
        formatAdminAuditDetail({
          result: 'ok',
          summary: `Admin cập nhật DB tiến độ (${summary.wordsCount} từ, ${summary.examsCount} bài thi).`,
          reason: params.reason,
        })
      );
    }
    await writeLocalDb(db);
    return finalRecord;
  });
}

export async function dbDeleteUserProgress(params: {
  userId: string;
  actor: string;
  reason?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const detail = formatAdminAuditDetail({
    result: 'ok',
    summary: 'Admin đã đặt lại (reset) toàn bộ dữ liệu học của tài khoản này.',
    reason: params.reason,
  });
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1Worker(`/api/progress/${encodeURIComponent(params.userId)}`, { method: 'DELETE' });
    await postD1AuditLog(
      params.actor,
      'admin_reset_data',
      params.userId,
      detail,
      now
    );
    return;
  }

  await withLocalDbLock(async () => {
    const db = await readLocalDb();
    const targetUser = db.users.find((u) => u.id === params.userId)?.username || params.userId;
    delete db.progress[params.userId];
    appendLocalAudit(
      db,
      params.actor,
      'admin_reset_data',
      targetUser,
      detail
    );
    await writeLocalDb(db);
  });
}

export async function dbGetAdminOverview(): Promise<{
  storageMode: StorageBackendMode;
  d1WorkerUrl: string | null;
  users: Array<
    PublicAuthUser & {
      stats: {
        wordsCount: number;
        examsCount: number;
        lessonsCount: number;
        streakCount: number;
        payloadBytes: number;
        syncedAt: string | null;
      };
    }
  >;
  totals: {
    totalUsers: number;
    activeUsers: number;
    totalWords: number;
    totalExams: number;
    totalLessons: number;
    totalBytes: number;
  };
  auditLogs: AuditLogEntry[];
}> {
  const mode = getStorageMode();
  let users: AuthUserRecord[] = [];
  let progressMap: Record<string, UserProgressRecord> = {};
  let auditLogs: AuditLogEntry[] = [];

  if (mode === 'cloudflare_d1') {
    await ensureD1Seeded();
    const res = await callD1Worker<{
      users: AuthUserRecord[];
      progress: UserProgressRecord[];
      auditLogs: AuditLogEntry[];
    }>('/api/admin/overview', { method: 'GET' });
    users = Array.isArray(res.users) ? res.users : [];
    for (const p of Array.isArray(res.progress) ? res.progress : []) {
      progressMap[p.userId] = p;
    }
    auditLogs = Array.isArray(res.auditLogs) ? res.auditLogs : [];
  } else {
    const db = await readLocalDb();
    users = db.users;
    progressMap = db.progress;
    auditLogs = db.auditLogs;
  }

  let totalWords = 0;
  let totalExams = 0;
  let totalLessons = 0;
  let totalBytes = 0;

  const enriched = users.map((u) => {
    const p = progressMap[u.id];
    const stats = {
      wordsCount: p?.wordsCount || 0,
      examsCount: p?.examsCount || 0,
      lessonsCount: p?.lessonsCount || 0,
      streakCount: p?.streakCount || 0,
      payloadBytes: p?.payloadBytes || 0,
      syncedAt: p?.updatedAt || null,
    };
    totalWords += stats.wordsCount;
    totalExams += stats.examsCount;
    totalLessons += stats.lessonsCount;
    totalBytes += stats.payloadBytes;
    return { ...toPublicUser(u), stats };
  });

  return {
    storageMode: mode,
    d1WorkerUrl: getD1EndpointUrl(),
    users: enriched,
    totals: {
      totalUsers: enriched.length,
      activeUsers: enriched.filter((u) => !u.disabled).length,
      totalWords,
      totalExams,
      totalLessons,
      totalBytes,
    },
    auditLogs: auditLogs.slice(0, 60),
  };
}

export const SNAPSHOT_BACKUP_SCOPE = 'learner_snapshot_not_full_dr' as const;
export const SNAPSHOT_BACKUP_WARNING =
  'This snapshot covers users/progress/devices/settings only. For full DR backup including orders, subscriptions, classes, chat, and auth hashes, use wrangler d1 export and D1 Time Travel.';

export async function dbExportFullSnapshot(
  actor: string,
  opts?: { limit?: number; offset?: number }
): Promise<Record<string, unknown>> {
  const now = new Date().toISOString();
  const limit =
    typeof opts?.limit === 'number' && Number.isFinite(opts.limit) && opts.limit >= 1
      ? Math.max(1, Math.min(200, Math.floor(opts.limit)))
      : 100;
  const offset =
    typeof opts?.offset === 'number' && Number.isFinite(opts.offset) && opts.offset >= 0
      ? Math.floor(opts.offset)
      : 0;

  if (getStorageMode() === 'cloudflare_d1') {
    try {
      await ensureD1Seeded();
      // Paginated single-request D1 batch export (SEC-04 / BE-06: bounds memory & CPU per page)
      const batchRes = await callD1Worker<{
        ok?: boolean;
        backupScope?: string;
        warning?: string;
        pagination?: {
          limit: number;
          offset: number;
          totalUsers: number;
          hasMore: boolean;
        };
        users?: PublicAuthUser[];
        progress?: UserProgressRecord[];
        devices?: Array<Record<string, unknown>>;
        settings?: Record<string, unknown>;
      }>(`/api/admin/export-snapshot?limit=${limit}&offset=${offset}`, { method: 'GET' });

      if (Array.isArray(batchRes.users) && Array.isArray(batchRes.progress)) {
        const progressByUserId = new Map<string, UserProgressRecord>();
        for (const p of batchRes.progress) {
          progressByUserId.set(p.userId, p);
        }

        let totalWords = 0;
        let totalExams = 0;
        let totalLessons = 0;
        let totalBytes = 0;
        const progressByUsername: Record<string, unknown> = {};

        const enrichedUsers = batchRes.users.map((u) => {
          const p = progressByUserId.get(u.id);
          const stats = {
            wordsCount: p?.wordsCount || 0,
            examsCount: p?.examsCount || 0,
            lessonsCount: p?.lessonsCount || 0,
            streakCount: p?.streakCount || 0,
            payloadBytes: p?.payloadBytes || 0,
            syncedAt: p?.updatedAt || null,
          };
          totalWords += stats.wordsCount;
          totalExams += stats.examsCount;
          totalLessons += stats.lessonsCount;
          totalBytes += stats.payloadBytes;
          if (p?.payloadJson) {
            try {
              progressByUsername[u.username] = JSON.parse(p.payloadJson);
            } catch {
              progressByUsername[u.username] = null;
            }
          }
          return { ...u, stats };
        });

        await postD1AuditLog(
          actor,
          'export_db',
          'database',
          `Xuất bản sao lưu snapshot học viên (${enrichedUsers.length} tài khoản, offset=${offset}, limit=${limit}).`,
          now
        );

        const pagination = batchRes.pagination ?? {
          limit,
          offset,
          totalUsers: offset + enrichedUsers.length,
          hasMore: false,
        };

        return {
          schema: 'wordnest-admin-db-snapshot-v1',
          backupScope: SNAPSHOT_BACKUP_SCOPE,
          warning: batchRes.warning || SNAPSHOT_BACKUP_WARNING,
          pagination,
          exportedAt: now,
          exportedBy: actor,
          storageMode: 'cloudflare_d1' as StorageBackendMode,
          totals: {
            totalUsers: enrichedUsers.length,
            activeUsers: enrichedUsers.filter((u) => !u.disabled).length,
            totalWords,
            totalExams,
            totalLessons,
            totalBytes,
          },
          users: enrichedUsers,
          progressByUsername,
          ...(Array.isArray(batchRes.devices) ? { devices: batchRes.devices } : {}),
          ...(batchRes.settings ? { settings: batchRes.settings } : {}),
        };
      }
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      if (status !== 404) {
        throw err;
      }
      // Backwards-compatible fallback for older D1 Workers without `/api/admin/export-snapshot`
    }
  }

  const overview = await dbGetAdminOverview();
  const totalUsersCount = overview.users.length;
  const pageUsers = overview.users.slice(offset, offset + limit);
  const progressByUsername: Record<string, unknown> = {};
  const BATCH_SIZE = 5;
  for (let i = 0; i < pageUsers.length; i += BATCH_SIZE) {
    const batch = pageUsers.slice(i, i + BATCH_SIZE);
    const records = await Promise.all(
      batch.map((u) => dbGetUserProgress(u.id, { isAdminRead: true }))
    );
    batch.forEach((u, idx) => {
      const rec = records[idx];
      if (rec?.payloadJson) {
        try {
          progressByUsername[u.username] = JSON.parse(rec.payloadJson);
        } catch {
          progressByUsername[u.username] = null;
        }
      }
    });
  }

  if (getStorageMode() === 'cloudflare_d1') {
    await postD1AuditLog(
      actor,
      'export_db',
      'database',
      `Xuất bản sao lưu snapshot học viên (${pageUsers.length} tài khoản, offset=${offset}, limit=${limit}).`,
      now
    );
  } else {
    await withLocalDbLock(async () => {
      const db = await readLocalDb();
      appendLocalAudit(
        db,
        actor,
        'export_db',
        'database',
        `Xuất bản sao lưu snapshot học viên (${pageUsers.length} tài khoản, offset=${offset}, limit=${limit}).`
      );
      await writeLocalDb(db);
    });
  }

  let pageWords = 0;
  let pageExams = 0;
  let pageLessons = 0;
  let pageBytes = 0;
  for (const u of pageUsers) {
    pageWords += u.stats.wordsCount;
    pageExams += u.stats.examsCount;
    pageLessons += u.stats.lessonsCount;
    pageBytes += u.stats.payloadBytes;
  }

  return {
    schema: 'wordnest-admin-db-snapshot-v1',
    backupScope: SNAPSHOT_BACKUP_SCOPE,
    warning: SNAPSHOT_BACKUP_WARNING,
    pagination: {
      limit,
      offset,
      totalUsers: totalUsersCount,
      hasMore: offset + pageUsers.length < totalUsersCount,
    },
    exportedAt: now,
    exportedBy: actor,
    storageMode: overview.storageMode,
    totals: {
      totalUsers: pageUsers.length,
      activeUsers: pageUsers.filter((u) => !u.disabled).length,
      totalWords: pageWords,
      totalExams: pageExams,
      totalLessons: pageLessons,
      totalBytes: pageBytes,
    },
    users: pageUsers,
    progressByUsername,
  };
}
