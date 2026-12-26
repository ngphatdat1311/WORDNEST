import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { dbCreateUser, dbGetUserProgress, dbListUsers } from './auth-db.server.ts';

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

/**
 * Parses CSV/TSV classroom rosters in `Email,MSSV,Họ tên` (or `Email;MSSV;Họ tên`) format.
 * Automatically skips header rows and deduplicates by email/MSSV.
 */
export function parseRosterCsv(rawText: string): ParsedRosterCsvRow[] {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: ParsedRosterCsvRow[] = [];
  const seen = new Set<string>();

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
    if (cells[0].includes('@')) {
      email = cells[0].toLowerCase();
      studentCode = cells[1].toUpperCase();
      displayName = cells[2] || email.split('@')[0];
    } else if (cells[1].includes('@')) {
      studentCode = cells[0].toUpperCase();
      email = cells[1].toLowerCase();
      displayName = cells[2] || email.split('@')[0];
    } else {
      continue;
    }

    if (!email.includes('@') || !studentCode) continue;
    const dedupKey = `${email}|${studentCode}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    rows.push({
      email,
      studentCode: studentCode.slice(0, 24),
      displayName: displayName.slice(0, 60),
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
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmp, filePath);
}

export async function listTeacherClasses(
  ownerUserId: string,
  includeAll: boolean
): Promise<TeacherClassroom[]> {
  const store = await readStore();
  const filtered = includeAll
    ? store.classes
    : store.classes.filter((c) => c.ownerUserId === ownerUserId);

  // Enrich active members with live progress metrics from auth-db when linked
  const enriched: TeacherClassroom[] = [];
  for (const cls of filtered) {
    const members: TeacherClassMember[] = [];
    for (const m of cls.members) {
      let nextM = { ...m };
      if (m.userId) {
        try {
          const prog = await dbGetUserProgress(m.userId);
          if (prog) {
            nextM = {
              ...nextM,
              weeklyFsrsCards: Math.max(nextM.weeklyFsrsCards, prog.wordsCount || 0),
              streakDays: prog.streakCount ?? nextM.streakDays,
              predictedToeicScore:
                prog.examsCount > 0
                  ? Math.min(990, 420 + prog.examsCount * 45 + Math.min(180, prog.wordsCount))
                  : nextM.predictedToeicScore,
            };
          }
        } catch {
          // keep snapshot
        }
      }
      members.push(nextM);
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
}): Promise<TeacherClassroom> {
  const store = await readStore();
  const existingCodes = new Set(store.classes.map((c) => c.joinCode));
  let joinCode = generateClassJoinCode(params.clubName || params.name);
  while (existingCodes.has(joinCode)) {
    joinCode = generateClassJoinCode();
  }
  const now = new Date().toISOString();
  const created: TeacherClassroom = {
    id: `cls_${crypto.randomBytes(6).toString('hex')}`,
    ownerUserId: params.ownerUserId,
    ownerName: params.ownerName,
    name: params.name.trim().slice(0, 80),
    clubName: (params.clubName || params.name).trim().slice(0, 80),
    joinCode,
    seatLimit: Math.max(3, Math.min(500, Math.floor(params.seatLimit || 30))),
    members: [],
    assignments: [],
    createdAt: now,
    updatedAt: now,
  };
  store.classes.unshift(created);
  await writeStore(store);
  return created;
}

export async function importMembersFromCsv(params: {
  classId: string;
  actorUserId: string;
  isAdmin: boolean;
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

  const store = await readStore();
  const cls = store.classes.find((c) => c.id === params.classId);
  if (!cls) throw new Error('Không tìm thấy lớp học.');
  if (!params.isAdmin && cls.ownerUserId !== params.actorUserId) {
    throw new Error('Bạn không có quyền quản trị lớp học này.');
  }

  const activeCount = cls.members.filter((m) => m.status === 'active').length;
  const remainingSeats = Math.max(0, cls.seatLimit - activeCount);
  if (remainingSeats === 0) {
    throw new Error(`Lớp đã đủ ${cls.seatLimit}/${cls.seatLimit} ghế. Hãy thu hồi ghế cũ hoặc nâng giới hạn ghế.`);
  }

  const existingUsers = await dbListUsers(true);
  const existingByEmail = new Map(
    existingUsers
      .filter((u) => u.email)
      .map((u) => [String(u.email).toLowerCase(), u])
  );
  const existingByUsername = new Map(existingUsers.map((u) => [u.username.toLowerCase(), u]));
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

  for (const row of rows) {
    if (importedCount >= remainingSeats) break;
    if (existingMemberEmails.has(row.email)) continue;

    let linkedUser = existingByEmail.get(row.email);
    if (!linkedUser) {
      const baseSlug = row.studentCode
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 16) || row.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14);
      let candidateUsername = `sv_${baseSlug}`.slice(0, 28);
      let suffix = 1;
      while (existingByUsername.has(candidateUsername)) {
        candidateUsername = `sv_${baseSlug.slice(0, 20)}${suffix}`;
        suffix += 1;
      }
      const tempPassword = `WN@${row.studentCode.slice(-4) || '2027'}${crypto.randomInt(10, 99)}`;
      try {
        const createdUser = await dbCreateUser({
          username: candidateUsername,
          displayName: row.displayName,
          password: tempPassword,
          role: 'learner',
          actor: params.actorUsername,
          email: row.email,
          emailVerified: true,
          planTier: 'club',
          clubName: cls.clubName,
        });
        linkedUser = createdUser;
        existingByUsername.set(candidateUsername, createdUser);
        provisionedAccounts.push({
          email: row.email,
          studentCode: row.studentCode,
          username: candidateUsername,
          tempPassword,
        });
      } catch {
        // Fallback if auth-db rejects; still add member roster entry
      }
    }

    cls.members.push({
      id: `mem_${crypto.randomBytes(5).toString('hex')}`,
      studentCode: row.studentCode,
      displayName: row.displayName,
      email: row.email,
      username: linkedUser?.username,
      userId: linkedUser?.id,
      status: 'active',
      seatAssignedAt: now,
      predictedToeicScore: 450,
      weeklyFsrsCards: 0,
      weeklyAssignmentsDone: 0,
      streakDays: 0,
    });
    existingMemberEmails.add(row.email);
    importedCount += 1;
  }

  cls.updatedAt = now;
  await writeStore(store);
  return { classroom: cls, importedCount, provisionedAccounts };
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
  const store = await readStore();
  const cls = store.classes.find((c) => c.id === params.classId);
  if (!cls) throw new Error('Không tìm thấy lớp học.');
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
  await writeStore(store);
  return cls;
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
  const store = await readStore();
  const cls = store.classes.find((c) => c.id === params.classId);
  if (!cls) throw new Error('Không tìm thấy lớp học.');
  if (!params.isAdmin && cls.ownerUserId !== params.actorUserId) {
    throw new Error('Bạn không có quyền chuyển ghế của lớp này.');
  }
  const oldMember = cls.members.find((m) => m.id === params.fromMemberId && m.status === 'active');
  if (!oldMember) {
    throw new Error('Không tìm thấy thành viên đang giữ ghế để thu hồi.');
  }
  const now = new Date().toISOString();
  oldMember.status = 'revoked';

  cls.members.push({
    id: `mem_${crypto.randomBytes(5).toString('hex')}`,
    studentCode: params.newStudentCode.trim().toUpperCase().slice(0, 24),
    displayName: params.newDisplayName.trim().slice(0, 60),
    email: params.newEmail.trim().toLowerCase(),
    status: 'active',
    seatAssignedAt: now,
    reallocatedFrom: `${oldMember.displayName} (${oldMember.studentCode})`,
    predictedToeicScore: 450,
    weeklyFsrsCards: 0,
    weeklyAssignmentsDone: 0,
    streakDays: 0,
  });
  cls.updatedAt = now;
  await writeStore(store);
  return cls;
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
  const store = await readStore();
  const cls = store.classes.find((c) => c.joinCode === cleanCode);
  if (!cls) {
    throw new Error(`Không tìm thấy lớp học nào có mã "${cleanCode}".`);
  }
  const already = cls.members.find(
    (m) =>
      m.status === 'active' &&
      (m.userId === params.userId || (params.email && m.email === params.email.toLowerCase()))
  );
  if (already) return cls;

  const activeCount = cls.members.filter((m) => m.status === 'active').length;
  if (activeCount >= cls.seatLimit) {
    throw new Error('Lớp học này đã đủ sĩ số. Vui lòng liên hệ giáo viên hoặc BCN CLB.');
  }

  const now = new Date().toISOString();
  cls.members.push({
    id: `mem_${crypto.randomBytes(5).toString('hex')}`,
    studentCode: (params.studentCode || params.username).trim().toUpperCase().slice(0, 24),
    displayName: params.displayName,
    email: (params.email || `${params.username}@student.wordnest.vn`).toLowerCase(),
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
  await writeStore(store);
  return cls;
}
