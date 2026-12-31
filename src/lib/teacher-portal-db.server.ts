import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { withPerFileLock } from './async-json-store.server.ts';
import {
  callD1WorkerJson,
  dbCreateUser,
  dbFindUserById,
  dbGetUserProgress,
  dbListUsers,
  dbUpdateUser,
  getCloudGatewayUrl,
  getRequestBearerToken,
  getStorageMode,
  isCloudGatewayMode,
} from './auth-db.server.ts';
import { commercialCancelActiveClubSubscriptions } from './commercial-db.server.ts';

export interface TeacherClassMember {
  id: string;
  studentCode: string;
  displayName: string;
  email: string;
  username?: string;
  userId?: string;
  status: 'active' | 'revoked';
  seatAssignedAt: string;
  reallocatedFrom?: string;
  /** Snapshot fallback metrics (merged live with auth-db progress when userId matches) */
  predictedToeicScore: number;
  weeklyFsrsCards: number;
  weeklyAssignmentsDone: number;
  streakDays: number;
  grantedClubEntitlement?: boolean;
  grantedByClassId?: string;
}

export interface TeacherAssignment {
  id: string;
  title: string;
  examId: string;
  targetLabel: string;
  dueAt: string;
  antiTabSwitch: boolean;
  createdAt: string;
}

export interface TeacherClassroom {
  id: string;
  ownerUserId: string;
  ownerName: string;
  name: string;
  clubName: string;
  joinCode: string;
  seatLimit: number;
  members: TeacherClassMember[];
  assignments: TeacherAssignment[];
  createdAt: string;
  updatedAt: string;
}

interface TeacherPortalStoreFile {
  version: number;
  classes: TeacherClassroom[];
}

export interface ParsedRosterCsvRow {
  email: string;
  studentCode: string;
  displayName: string;
}

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateClassJoinCode(prefixHint?: string): string {
  const cleanPrefix = (prefixHint || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 2);
  let out = cleanPrefix;
  const bytes = crypto.randomBytes(8);
  let i = 0;
  while (out.length < 6) {
    out += JOIN_CODE_ALPHABET[bytes[i % bytes.length] % JOIN_CODE_ALPHABET.length];
    i += 1;
  }
  return out.slice(0, 6);
}

// Disallow leading +/-/@ to prevent CWE-1236 CSV formula injection on exported rosters
const STRICT_ROSTER_EMAIL_RE = /^[a-zA-Z0-9][a-zA-Z0-9._%+-]{0,63}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function sanitizeRosterField(raw: string, maxLen: number): string {
  // Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) and control chars
  const cleaned = String(raw || '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .trim()
    .replace(/^[=+\-@\t\r]+/, '')
    .trim();
  return cleaned.slice(0, maxLen);
}

/**
 * Parses CSV/TSV classroom rosters in `Email,MSSV,Họ tên` (or `Email;MSSV;Họ tên`) format.
 * Automatically strips UTF-8 BOM, skips header rows, and deduplicates by email and MSSV.
 */
export function parseRosterCsv(rawText: string): ParsedRosterCsvRow[] {
  const lines = String(rawText || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: ParsedRosterCsvRow[] = [];
  const seenEmails = new Set<string>();
  const seenStudentCodes = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const delim = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const cells = line.split(delim).map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (cells.length < 2) continue;

    // Skip header row
    const firstLow = cells[0].toLowerCase();
    const secondLow = (cells[1] || '').toLowerCase();
    if (
      i === 0 &&
      (firstLow.includes('email') ||
        firstLow.includes('mssv') ||
        secondLow.includes('mssv') ||
        secondLow.includes('student'))
    ) {
      continue;
    }

    // Support both `Email, MSSV, Name` and `MSSV, Email, Name`
    let email = '';
    let studentCode = '';
    let displayName = '';
    if (STRICT_ROSTER_EMAIL_RE.test(cells[0])) {
      email = cells[0].toLowerCase();
      studentCode = sanitizeRosterField(cells[1], 24).toUpperCase();
      displayName = sanitizeRosterField(cells[2] || email.split('@')[0], 60);
    } else if (STRICT_ROSTER_EMAIL_RE.test(cells[1])) {
      studentCode = sanitizeRosterField(cells[0], 24).toUpperCase();
      email = cells[1].toLowerCase();
      displayName = sanitizeRosterField(cells[2] || email.split('@')[0], 60);
    } else {
      continue;
    }

    if (!STRICT_ROSTER_EMAIL_RE.test(email) || !studentCode) continue;
    if (seenEmails.has(email) || seenStudentCodes.has(studentCode)) continue;
    seenEmails.add(email);
    seenStudentCodes.add(studentCode);
    rows.push({
      email,
      studentCode,
      displayName: displayName || email.split('@')[0].slice(0, 60),
    });
  }
  return rows;
}

function getTeacherDbPath(): string {
  if (process.env.WORDNEST_TEACHER_DB_PATH) {
    return path.resolve(process.env.WORDNEST_TEACHER_DB_PATH);
  }
  const baseDir =
    process.env.WORDNEST_DATA_DIR ||
    path.join(process.cwd(), '.wordnest-data');
  return path.join(baseDir, 'teacher-portal-db.json');
}

async function readStore(): Promise<TeacherPortalStoreFile> {
  const filePath = getTeacherDbPath();
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, 'utf8');
    const parsed = JSON.parse(raw) as TeacherPortalStoreFile;
    if (parsed && Array.isArray(parsed.classes)) return parsed;
  } catch {
    // fresh store
  }
  return { version: 1, classes: [] };
}

async function writeStore(store: TeacherPortalStoreFile): Promise<void> {
  const filePath = getTeacherDbPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmp, filePath);
}

export async function listTeacherClassesRawLocal(): Promise<TeacherClassroom[]> {
  const store = await readStore();
  return store.classes;
}

export interface LearnerClassMembership {
  classId: string;
  className: string;
  clubName: string;
  ownerName: string;
  joinCode: string;
  membershipConfirmed?: boolean;
  assignments: TeacherAssignment[];
}

function isD1TeacherMode(): boolean {
  return getStorageMode() === 'cloudflare_d1' && !process.env.WORDNEST_TEACHER_DB_PATH;
}

function withTeacherStoreLock<T>(task: () => Promise<T>): Promise<T> {
  return withPerFileLock(getTeacherDbPath(), task);
}

async function d1LoadClassById(classId: string): Promise<TeacherClassroom | null> {
  try {
    const res = await callD1WorkerJson<{ classroom?: TeacherClassroom }>(
      `/api/teacher/classes/${encodeURIComponent(classId)}`,
      { method: 'GET' }
    );
    return res.classroom || null;
  } catch {
    return null;
  }
}

async function d1LoadClassByCode(joinCode: string): Promise<TeacherClassroom | null> {
  try {
    const res = await callD1WorkerJson<{ classroom?: TeacherClassroom }>(
      `/api/teacher/classes/by-code/${encodeURIComponent(joinCode)}`,
      { method: 'GET' }
    );
    return res.classroom || null;
  } catch {
    return null;
  }
}

async function d1SaveClass(
  classroom: TeacherClassroom,
  expectedUpdatedAt?: string | null,
  isAdmin?: boolean
): Promise<TeacherClassroom> {
  const payload = {
    classroom,
    ...(expectedUpdatedAt !== undefined ? { expectedUpdatedAt } : {}),
    ...(typeof isAdmin === 'boolean' ? { isAdmin } : {}),
  };
  const res = await callD1WorkerJson<{ ok?: boolean; classroom?: TeacherClassroom }>(
    `/api/teacher/classes/${encodeURIComponent(classroom.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
  return res.classroom || classroom;
}

export async function listLearnerClassAssignments(params: {
  userId: string;
  email?: string | null;
}): Promise<LearnerClassMembership[]> {
  if (isCloudGatewayMode()) {
    const cloudUrl = getCloudGatewayUrl();
    const bearer = getRequestBearerToken();
    if (!cloudUrl || !bearer) return [];
    try {
      const res = await fetch(`${cloudUrl}/public/teacher/learner-assignments`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${bearer}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return [];
      const data = (await res.json().catch(() => null)) as {
        memberships?: LearnerClassMembership[];
      } | null;
      return Array.isArray(data?.memberships) ? data.memberships : [];
    } catch {
      return [];
    }
  }

  if (isD1TeacherMode()) {
    const qs = new URLSearchParams({ userId: params.userId });
    if (params.email) qs.set('email', params.email.trim().toLowerCase());
    const data = await callD1WorkerJson<{ memberships?: LearnerClassMembership[] }>(
      `/api/teacher/learner-assignments?${qs.toString()}`,
      { method: 'GET' }
    );
    return Array.isArray(data.memberships) ? data.memberships : [];
  }

  const store = await readStore();
  const normalizedEmail = params.email ? params.email.trim().toLowerCase() : null;
  const memberships: LearnerClassMembership[] = [];
  for (const cls of store.classes) {
    const isLinkedByUserId = cls.members.some(
      (m) => m.status === 'active' && m.userId === params.userId
    );
    const isMatchedByEmail = Boolean(
      normalizedEmail &&
        cls.members.some(
          (m) => m.status === 'active' && m.email.toLowerCase() === normalizedEmail
        )
    );
    if (!isLinkedByUserId && !isMatchedByEmail) continue;
    memberships.push({
      classId: cls.id,
      className: cls.name,
      clubName: cls.clubName,
      ownerName: cls.ownerName,
      joinCode: cls.joinCode,
      membershipConfirmed: isLinkedByUserId,
      assignments: cls.assignments,
    });
  }
  return memberships;
}

export async function listTeacherClasses(
  ownerUserId: string,
  includeAll: boolean
): Promise<TeacherClassroom[]> {
  let filtered: TeacherClassroom[];
  if (isD1TeacherMode()) {
    const qs = new URLSearchParams({
      ownerUserId,
      includeAll: includeAll ? '1' : '0',
    });
    const res = await callD1WorkerJson<{ classes?: TeacherClassroom[] }>(
      `/api/teacher/classes?${qs.toString()}`,
      { method: 'GET' }
    );
    filtered = Array.isArray(res.classes) ? res.classes : [];
  } else {
    const store = await readStore();
    filtered = includeAll
      ? store.classes
      : store.classes.filter((c) => c.ownerUserId === ownerUserId);
  }

  // Never call `dbGetUserProgress(m.userId)` in Cloud Gateway mode because `/public/progress`
  // is strictly scoped to the caller's own Bearer token (which would stamp the teacher's progress onto students).
  const canReadMemberProgress = !isCloudGatewayMode();

  // Enrich active members with live progress metrics from auth-db in bounded batches (avoids sequential N+1 latency)
  const enriched: TeacherClassroom[] = [];
  for (const cls of filtered) {
    const members: TeacherClassMember[] = cls.members.map((m) => ({ ...m }));
    if (canReadMemberProgress) {
      const linkedIndices: number[] = [];
      for (let idx = 0; idx < members.length; idx++) {
        if (members[idx].userId && members[idx].status === 'active') {
          linkedIndices.push(idx);
        }
      }
      const CHUNK_SIZE = 10;
      for (let start = 0; start < linkedIndices.length; start += CHUNK_SIZE) {
        const batch = linkedIndices.slice(start, start + CHUNK_SIZE);
        await Promise.all(
          batch.map(async (idx) => {
            const m = members[idx];
            if (!m.userId) return;
            try {
              const prog = await dbGetUserProgress(m.userId);
              if (prog) {
                members[idx] = {
                  ...m,
                  weeklyFsrsCards: Math.max(m.weeklyFsrsCards, prog.wordsCount || 0),
                  streakDays: prog.streakCount ?? m.streakDays,
                  predictedToeicScore:
                    prog.examsCount > 0
                      ? Math.min(990, 420 + prog.examsCount * 45 + Math.min(180, prog.wordsCount))
                      : m.predictedToeicScore,
                };
              }
            } catch {
              // keep snapshot
            }
          })
        );
      }
    }
    enriched.push({ ...cls, members });
  }
  return enriched;
}

export async function createTeacherClassroom(params: {
  ownerUserId: string;
  ownerName: string;
  name: string;
  clubName?: string;
  seatLimit?: number;
  isAdmin?: boolean;
}): Promise<TeacherClassroom> {
  const maxSeatCap = params.isAdmin ? 500 : 100;
  const now = new Date().toISOString();
  // BE-02: Non-admin teachers/club leaders cannot spoof another club's name — lock to their assigned clubName when set
  let effectiveClubName = (params.clubName || params.name).trim().slice(0, 80);
  if (!params.isAdmin && !isCloudGatewayMode()) {
    const ownerRecord = await dbFindUserById(params.ownerUserId).catch(() => null);
    if (ownerRecord?.clubName && ownerRecord.clubName.trim()) {
      effectiveClubName = ownerRecord.clubName.trim().slice(0, 80);
    }
  }

  if (isD1TeacherMode()) {
    let joinCode = generateClassJoinCode(effectiveClubName || params.name);
    for (let attempt = 0; attempt < 8; attempt++) {
      const existing = await d1LoadClassByCode(joinCode);
      if (!existing) break;
      joinCode = generateClassJoinCode();
    }
    const created: TeacherClassroom = {
      id: `cls_${crypto.randomBytes(6).toString('hex')}`,
      ownerUserId: params.ownerUserId,
      ownerName: params.ownerName,
      name: params.name.trim().slice(0, 80),
      clubName: effectiveClubName,
      joinCode,
      seatLimit: Math.max(3, Math.min(maxSeatCap, Math.floor(params.seatLimit || 30))),
      members: [],
      assignments: [],
      createdAt: now,
      updatedAt: now,
    };
    return d1SaveClass(created, null, Boolean(params.isAdmin));
  }

  return withTeacherStoreLock(async () => {
    const store = await readStore();
    const existingCodes = new Set(store.classes.map((c) => c.joinCode));
    let joinCode = generateClassJoinCode(effectiveClubName || params.name);
    while (existingCodes.has(joinCode)) {
      joinCode = generateClassJoinCode();
    }
    const created: TeacherClassroom = {
      id: `cls_${crypto.randomBytes(6).toString('hex')}`,
      ownerUserId: params.ownerUserId,
      ownerName: params.ownerName,
      name: params.name.trim().slice(0, 80),
      clubName: effectiveClubName,
      joinCode,
      seatLimit: Math.max(3, Math.min(maxSeatCap, Math.floor(params.seatLimit || 30))),
      members: [],
      assignments: [],
      createdAt: now,
      updatedAt: now,
    };
    store.classes.unshift(created);
    await writeStore(store);
    return created;
  });
}

export async function importMembersFromCsv(params: {
  classId: string;
  actorUserId: string;
  isAdmin: boolean;
  /** Explicit billing_ops authorization required to mint paid 90-day `club` plans via CSV import. */
  canGrantClubTier?: boolean;
  actorUsername: string;
  csvText: string;
}): Promise<{
  classroom: TeacherClassroom;
  importedCount: number;
  provisionedAccounts: Array<{ email: string; studentCode: string; username: string; tempPassword: string }>;
}> {
  const rows = parseRosterCsv(params.csvText);
  if (rows.length === 0) {
    throw new Error('Không đọc được dòng học viên hợp lệ nào. Đúng định dạng: Email,MSSV,Họ tên');
  }

  const applyImportToClassroom = async (cls: TeacherClassroom) => {
    if (!params.isAdmin && cls.ownerUserId !== params.actorUserId) {
      throw new Error('Bạn không có quyền quản trị lớp học này.');
    }

    const activeCount = cls.members.filter((m) => m.status === 'active').length;
    const remainingSeats = Math.max(0, cls.seatLimit - activeCount);
    if (remainingSeats === 0) {
      throw new Error(`Lớp đã đủ ${cls.seatLimit}/${cls.seatLimit} ghế. Hãy thu hồi ghế cũ hoặc nâng giới hạn ghế.`);
    }

    const existingUsers = await dbListUsers(true);
    const existingEmailSet = new Set(
      existingUsers
        .filter((u) => u.email)
        .map((u) => String(u.email).toLowerCase())
    );
    const existingUsernameSet = new Set(existingUsers.map((u) => u.username.toLowerCase()));
    const existingMemberEmails = new Set(
      cls.members.filter((m) => m.status === 'active').map((m) => m.email.toLowerCase())
    );

    const provisionedAccounts: Array<{
      email: string;
      studentCode: string;
      username: string;
      tempPassword: string;
    }> = [];
    let importedCount = 0;
    const now = new Date().toISOString();
    // Bounded 90-day club grant for admin-provisioned seats (never perpetual null).
    // Non-admin teachers provision `free` accounts until club billing/codes are redeemed.
    const adminClubExpiresAt = new Date(Date.now() + 90 * 86400_000).toISOString();

    for (const row of rows) {
      if (importedCount >= remainingSeats) break;
      if (existingMemberEmails.has(row.email)) continue;

      let provisionedUsername: string | undefined;
      let provisionedUserId: string | undefined;

      // Security P0 anti-IDOR: NEVER silently attach an existing platform user by email or expose their
      // username/learning stats without consent. Existing accounts stay unlinked until they opt in via joinCode.
      if (!existingEmailSet.has(row.email)) {
        const baseSlug = row.studentCode
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 16) || row.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14);
        let candidateUsername = `sv_${baseSlug}`.slice(0, 28);
        let suffix = 1;
        while (existingUsernameSet.has(candidateUsername)) {
          candidateUsername = `sv_${baseSlug.slice(0, 20)}${suffix}`;
          suffix += 1;
        }
        const tempPassword = `WN@${crypto.randomBytes(6).toString('base64url')}`;
        const grantClub = params.canGrantClubTier ?? params.isAdmin;
        try {
          const createdUser = await dbCreateUser({
            username: candidateUsername,
            displayName: row.displayName,
            password: tempPassword,
            role: 'learner',
            actor: params.actorUsername,
            mustChangePassword: true,
            email: row.email,
            emailVerified: true,
            planTier: grantClub ? 'club' : 'free',
            planExpiresAt: grantClub ? adminClubExpiresAt : null,
            clubName: cls.clubName,
          });
          provisionedUsername = createdUser.username;
          provisionedUserId = createdUser.id;
          existingUsernameSet.add(candidateUsername);
          existingEmailSet.add(row.email);
          provisionedAccounts.push({
            email: row.email,
            studentCode: row.studentCode,
            username: candidateUsername,
            tempPassword,
          });
        } catch {
          // Fallback if auth-db rejects; still add unlinked member roster entry
        }
      }

      cls.members.push({
        id: `mem_${crypto.randomBytes(5).toString('hex')}`,
        studentCode: row.studentCode,
        displayName: row.displayName,
        email: row.email,
        username: provisionedUsername,
        userId: provisionedUserId,
        status: 'active',
        seatAssignedAt: now,
        predictedToeicScore: 450,
        weeklyFsrsCards: 0,
        weeklyAssignmentsDone: 0,
        streakDays: 0,
        ...(provisionedUserId && Boolean(params.canGrantClubTier ?? params.isAdmin)
          ? { grantedClubEntitlement: true, grantedByClassId: cls.id }
          : { grantedClubEntitlement: false }),
      });
      existingMemberEmails.add(row.email);
      importedCount += 1;
    }

    cls.updatedAt = now;
    return { classroom: cls, importedCount, provisionedAccounts };
  };

  if (isD1TeacherMode()) {
    const cls = await d1LoadClassById(params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    const prevUpdatedAt = cls.updatedAt;
    const result = await applyImportToClassroom(cls);
    result.classroom = await d1SaveClass(result.classroom, prevUpdatedAt);
    return result;
  }

  return withTeacherStoreLock(async () => {
    const store = await readStore();
    const cls = store.classes.find((c) => c.id === params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    const result = await applyImportToClassroom(cls);
    await writeStore(store);
    return result;
  });
}

export async function createClassAssignment(params: {
  classId: string;
  actorUserId: string;
  isAdmin: boolean;
  title: string;
  examId: string;
  targetLabel: string;
  dueAt: string;
  antiTabSwitch: boolean;
}): Promise<TeacherClassroom> {
  const apply = (cls: TeacherClassroom) => {
    if (!params.isAdmin && cls.ownerUserId !== params.actorUserId) {
      throw new Error('Bạn không có quyền giao bài cho lớp học này.');
    }
    const now = new Date().toISOString();
    cls.assignments.unshift({
      id: `asg_${crypto.randomBytes(5).toString('hex')}`,
      title: params.title.trim().slice(0, 120),
      examId: params.examId.trim().slice(0, 80),
      targetLabel: params.targetLabel.trim().slice(0, 80),
      dueAt: params.dueAt,
      antiTabSwitch: Boolean(params.antiTabSwitch),
      createdAt: now,
    });
    cls.updatedAt = now;
    return cls;
  };

  if (isD1TeacherMode()) {
    const cls = await d1LoadClassById(params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    const prevUpdatedAt = cls.updatedAt;
    const updated = apply(cls);
    return d1SaveClass(updated, prevUpdatedAt);
  }

  return withTeacherStoreLock(async () => {
    const store = await readStore();
    const cls = store.classes.find((c) => c.id === params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    const updated = apply(cls);
    await writeStore(store);
    return updated;
  });
}

export async function updateClassAssignment(params: {
  classId: string;
  actorUserId: string;
  isAdmin: boolean;
  assignmentId: string;
  title?: string;
  dueDate?: string;
  dueAt?: string;
  antiTabSwitch?: boolean;
}): Promise<TeacherClassroom> {
  const assignmentId = String(params.assignmentId || '').trim();
  if (!assignmentId) {
    throw new Error('Thiếu mã bài tập cần chỉnh sửa.');
  }
  const rawDue = params.dueDate !== undefined ? params.dueDate : params.dueAt;

  if (isD1TeacherMode()) {
    const res = await callD1WorkerJson<{ ok?: boolean; classroom?: TeacherClassroom }>(
      `/api/teacher/classes/${encodeURIComponent(params.classId)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          action: 'update_assignment',
          actorUserId: params.actorUserId,
          isAdmin: params.isAdmin,
          assignmentId,
          ...(params.title !== undefined ? { title: params.title } : {}),
          ...(rawDue !== undefined ? { dueDate: rawDue, dueAt: rawDue } : {}),
          ...(typeof params.antiTabSwitch === 'boolean' ? { antiTabSwitch: params.antiTabSwitch } : {}),
        }),
      }
    );
    if (!res.classroom) throw new Error('Không thể cập nhật bài tập trên máy chủ.');
    return res.classroom;
  }

  return withTeacherStoreLock(async () => {
    const store = await readStore();
    const cls = store.classes.find((c) => c.id === params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    if (!params.isAdmin && cls.ownerUserId !== params.actorUserId) {
      throw new Error('Bạn không có quyền chỉnh sửa bài tập của lớp học này.');
    }
    const asg = cls.assignments.find((a) => a.id === assignmentId);
    if (!asg) throw new Error('Không tìm thấy bài tập cần cập nhật.');

    if (params.title !== undefined) {
      const cleanTitle = String(params.title).trim().slice(0, 120);
      if (!cleanTitle) throw new Error('Tiêu đề bài tập không được để trống.');
      asg.title = cleanTitle;
    }
    if (rawDue !== undefined) {
      const cleanDue = String(rawDue).trim().slice(0, 32);
      if (!cleanDue) throw new Error('Hạn nộp bài tập không hợp lệ.');
      asg.dueAt = cleanDue;
    }
    if (typeof params.antiTabSwitch === 'boolean') {
      asg.antiTabSwitch = params.antiTabSwitch;
    }
    cls.updatedAt = new Date().toISOString();
    await writeStore(store);
    return cls;
  });
}

export async function deleteClassAssignment(params: {
  classId: string;
  actorUserId: string;
  isAdmin: boolean;
  assignmentId: string;
}): Promise<TeacherClassroom> {
  const assignmentId = String(params.assignmentId || '').trim();
  if (!assignmentId) {
    throw new Error('Thiếu mã bài tập cần xóa.');
  }

  if (isD1TeacherMode()) {
    const res = await callD1WorkerJson<{ ok?: boolean; classroom?: TeacherClassroom }>(
      `/api/teacher/classes/${encodeURIComponent(params.classId)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          action: 'delete_assignment',
          actorUserId: params.actorUserId,
          isAdmin: params.isAdmin,
          assignmentId,
        }),
      }
    );
    if (!res.classroom) throw new Error('Không thể xóa bài tập trên máy chủ.');
    return res.classroom;
  }

  return withTeacherStoreLock(async () => {
    const store = await readStore();
    const cls = store.classes.find((c) => c.id === params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    if (!params.isAdmin && cls.ownerUserId !== params.actorUserId) {
      throw new Error('Bạn không có quyền xóa bài tập của lớp học này.');
    }
    const idx = cls.assignments.findIndex((a) => a.id === assignmentId);
    if (idx === -1) throw new Error('Không tìm thấy bài tập cần xóa.');
    cls.assignments.splice(idx, 1);
    cls.updatedAt = new Date().toISOString();
    await writeStore(store);
    return cls;
  });
}

export async function reallocateClassSeat(params: {
  classId: string;
  actorUserId: string;
  isAdmin: boolean;
  fromMemberId: string;
  newDisplayName: string;
  newEmail: string;
  newStudentCode: string;
}): Promise<TeacherClassroom> {
  const cleanNewEmail = String(params.newEmail || '').trim().toLowerCase();
  if (!STRICT_ROSTER_EMAIL_RE.test(cleanNewEmail)) {
    throw new Error('Địa chỉ email thành viên mới không hợp lệ.');
  }
  const cleanNewDisplayName = sanitizeRosterField(params.newDisplayName, 60);
  const cleanNewStudentCode = sanitizeRosterField(params.newStudentCode || 'SVNEW', 24).toUpperCase() || 'SVNEW';
  if (!cleanNewDisplayName) {
    throw new Error('Vui lòng nhập họ tên hợp lệ cho thành viên mới.');
  }

  const revokeOldClubEntitlementIfNeeded = async (
    clsId: string,
    clubName: string,
    oldUserId: string | undefined
  ) => {
    // Revoke club entitlement ONLY AFTER classroom CAS save succeeds, and ONLY when the
    // learner's club tier belongs to THIS club and they are not active in another same-club class.
    if (!oldUserId || isCloudGatewayMode()) return;
    try {
      const oldUser = await dbFindUserById(oldUserId);
      const targetClubNorm = clubName.trim().toLowerCase();
      const userClubNorm = (oldUser?.clubName || '').trim().toLowerCase();
      const belongsToThisClub = Boolean(targetClubNorm && userClubNorm && userClubNorm === targetClubNorm);
      if (oldUser && oldUser.role === 'learner' && oldUser.planTier === 'club' && belongsToThisClub) {
        let stillActiveInSameClub = false;
        if (isD1TeacherMode()) {
          const memberships = await listLearnerClassAssignments({
            userId: oldUser.id,
            email: oldUser.emailVerified ? oldUser.email || null : null,
          });
          stillActiveInSameClub = memberships.some(
            (m) => m.classId !== clsId && m.clubName.trim().toLowerCase() === targetClubNorm
          );
        } else {
          const storeClasses = await listTeacherClassesRawLocal();
          stillActiveInSameClub = storeClasses.some(
            (other) =>
              other.id !== clsId &&
              other.clubName.trim().toLowerCase() === targetClubNorm &&
              other.members.some((m) => m.status === 'active' && m.userId === oldUser.id)
          );
        }
        if (!stillActiveInSameClub) {
          await commercialCancelActiveClubSubscriptions({
            userId: oldUser.id,
            clubName,
          }).catch(() => {});
          await dbUpdateUser({
            userId: oldUser.id,
            planTier: 'free',
            planExpiresAt: null,
            clubName: null,
            actor: `teacher:${params.actorUserId}`,
            actorId: params.actorUserId,
          });
        }
      }
    } catch {
      // Non-fatal fallback; roster seat revocation already persisted
    }
  };

  const apply = (cls: TeacherClassroom): { classroom: TeacherClassroom; revokedUserId?: string } => {
    if (!params.isAdmin && cls.ownerUserId !== params.actorUserId) {
      throw new Error('Bạn không có quyền chuyển ghế của lớp này.');
    }
    const oldMember = cls.members.find((m) => m.id === params.fromMemberId && m.status === 'active');
    if (!oldMember) {
      throw new Error('Không tìm thấy thành viên đang giữ ghế để thu hồi.');
    }
    // BE-07: Prevent duplicate active member with the same email in this classroom
    if (
      cls.members.some(
        (m) => m.status === 'active' && m.id !== oldMember.id && m.email.trim().toLowerCase() === cleanNewEmail
      )
    ) {
      throw new Error('Email thành viên mới đã đang có ghế hoạt động trong lớp này.');
    }
    const now = new Date().toISOString();
    oldMember.status = 'revoked';

    cls.members.push({
      id: `mem_${crypto.randomBytes(5).toString('hex')}`,
      studentCode: cleanNewStudentCode,
      displayName: cleanNewDisplayName,
      email: cleanNewEmail,
      status: 'active',
      seatAssignedAt: now,
      reallocatedFrom: `${oldMember.displayName} (${oldMember.studentCode})`,
      predictedToeicScore: 450,
      weeklyFsrsCards: 0,
      weeklyAssignmentsDone: 0,
      streakDays: 0,
      grantedClubEntitlement: false,
    });
    cls.updatedAt = now;
    return {
      classroom: cls,
      revokedUserId: oldMember.grantedClubEntitlement === false ? undefined : oldMember.userId,
    };
  };

  if (isD1TeacherMode()) {
    const cls = await d1LoadClassById(params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    const prevUpdatedAt = cls.updatedAt;
    const { classroom: updated, revokedUserId } = apply(cls);
    const saved = await d1SaveClass(updated, prevUpdatedAt);
    await revokeOldClubEntitlementIfNeeded(saved.id, saved.clubName, revokedUserId);
    return saved;
  }

  let revokedUserId: string | undefined;
  let savedClubName = '';
  let savedClassId = '';
  const saved = await withTeacherStoreLock(async () => {
    const store = await readStore();
    const cls = store.classes.find((c) => c.id === params.classId);
    if (!cls) throw new Error('Không tìm thấy lớp học.');
    const applied = apply(cls);
    revokedUserId = applied.revokedUserId;
    savedClubName = applied.classroom.clubName;
    savedClassId = applied.classroom.id;
    await writeStore(store);
    return applied.classroom;
  });
  await revokeOldClubEntitlementIfNeeded(savedClassId, savedClubName, revokedUserId);
  return saved;
}

export async function joinClassByCode(params: {
  joinCode: string;
  userId: string;
  username: string;
  displayName: string;
  email?: string | null;
  studentCode?: string;
}): Promise<TeacherClassroom> {
  const cleanCode = params.joinCode.trim().toUpperCase();
  if (cleanCode.length !== 6) {
    throw new Error('Mã lớp học phải gồm đúng 6 ký tự (VD: BK69A1).');
  }

  const apply = (cls: TeacherClassroom): { classroom: TeacherClassroom; mutated: boolean } => {
    const normalizedEmail = params.email ? params.email.trim().toLowerCase() : null;
    const already = cls.members.find(
      (m) =>
        m.status === 'active' &&
        (m.userId === params.userId || (normalizedEmail && m.email === normalizedEmail))
    );
    if (already) {
      // Learner explicitly opted in by joining with the 6-char code -> safely link userId/username
      if (!already.userId) {
        already.userId = params.userId;
        already.username = params.username;
        cls.updatedAt = new Date().toISOString();
        return { classroom: cls, mutated: true };
      }
      return { classroom: cls, mutated: false };
    }

    const wasRevoked = cls.members.find(
      (m) =>
        m.status === 'revoked' &&
        (m.userId === params.userId || (normalizedEmail && m.email === normalizedEmail))
    );
    if (wasRevoked) {
      throw new Error('Suất học của bạn trong lớp này đã bị thu hồi. Vui lòng liên hệ giáo viên để được cấp lại.');
    }

    const activeCount = cls.members.filter((m) => m.status === 'active').length;
    if (activeCount >= cls.seatLimit) {
      throw new Error('Lớp học này đã đủ sĩ số. Vui lòng liên hệ giáo viên hoặc BCN CLB.');
    }

    const now = new Date().toISOString();
    cls.members.push({
      id: `mem_${crypto.randomBytes(5).toString('hex')}`,
      studentCode: (params.studentCode || params.username).trim().toUpperCase().slice(0, 24),
      displayName: params.displayName,
      email: (normalizedEmail || `${params.username}@student.wordnest.io.vn`).toLowerCase(),
      username: params.username,
      userId: params.userId,
      status: 'active',
      seatAssignedAt: now,
      predictedToeicScore: 480,
      weeklyFsrsCards: 0,
      weeklyAssignmentsDone: 0,
      streakDays: 1,
    });
    cls.updatedAt = now;
    return { classroom: cls, mutated: true };
  };

  if (isCloudGatewayMode()) {
    const cloudUrl = getCloudGatewayUrl();
    const bearer = getRequestBearerToken();
    if (!cloudUrl || !bearer) {
      throw new Error('Cần đăng nhập trực tuyến để tham gia lớp học bằng mã lớp.');
    }
    const res = await fetch(`${cloudUrl}/public/teacher/join`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        joinCode: cleanCode,
        studentCode: params.studentCode,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
    const data = (await res.json().catch(() => null)) as {
      classroom?: TeacherClassroom;
      error?: string;
    } | null;
    if (!res.ok || !data?.classroom) {
      throw new Error(data?.error || `Không tìm thấy lớp học nào có mã "${cleanCode}".`);
    }
    return data.classroom;
  }

  if (isD1TeacherMode()) {
    const data = await callD1WorkerJson<{ ok?: boolean; classroom?: TeacherClassroom; error?: string }>(
      '/api/teacher/classes/join',
      {
        method: 'POST',
        body: JSON.stringify({
          joinCode: cleanCode,
          userId: params.userId,
          username: params.username,
          displayName: params.displayName,
          email: params.email || null,
          studentCode: params.studentCode,
        }),
      }
    );
    if (!data?.classroom) {
      throw new Error(data?.error || `Không tìm thấy lớp học nào có mã "${cleanCode}".`);
    }
    return data.classroom;
  }

  return withTeacherStoreLock(async () => {
    const store = await readStore();
    const cls = store.classes.find((c) => c.joinCode === cleanCode);
    if (!cls) {
      throw new Error(`Không tìm thấy lớp học nào có mã "${cleanCode}".`);
    }
    const { classroom, mutated } = apply(cls);
    if (mutated) {
      await writeStore(store);
    }
    return classroom;
  });
}

export async function deleteTeacherClassroomByAdmin(classId: string): Promise<{
  deleted: boolean;
  className?: string;
}> {
  const cleanId = String(classId || '').trim();
  if (!cleanId) return { deleted: false };

  if (isD1TeacherMode()) {
    const data = await callD1WorkerJson<{ ok?: boolean; deleted?: boolean; className?: string }>(
      `/api/teacher/classes/${encodeURIComponent(cleanId)}`,
      { method: 'DELETE' }
    );
    return { deleted: Boolean(data?.deleted), className: data?.className };
  }

  return withTeacherStoreLock(async () => {
    const store = await readStore();
    const target = store.classes.find((c) => c.id === cleanId);
    if (!target) return { deleted: false };
    store.classes = store.classes.filter((c) => c.id !== cleanId);
    await writeStore(store);
    return { deleted: true, className: target.name };
  });
}
