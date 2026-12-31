import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { hasAdminScope } from './admin-rbac.ts';
import { withPerFileLock } from './async-json-store.server.ts';
import {
  callD1WorkerJson,
  CloudGatewayHttpError,
  dbFindUserById,
  dbListUsers,
  getCloudGatewayUrl,
  getRequestBearerToken,
  getStorageMode,
  isCloudGatewayMode,
  type PublicAuthUser,
} from './auth-db.server.ts';
import {
  buildDirectConversationKey,
  buildFriendPairKey,
  buildMessagePreview,
  CHAT_LIMITS,
  DEFAULT_ADMIN_AUTO_REPLY_BODY,
  formatRoleBadgeLabel,
  isValidChatReportReason,
  isValidChatReportStatus,
  isValidFriendRequestAction,
  normalizeFriendHandleQuery,
  sanitizeChatContentRef,
  sanitizeChatMessageBody,
  sanitizeClientMessageId,
  sanitizeFriendRequestNote,
  sanitizeReportNote,
  type ChatBlockEntry,
  type ChatClassRoomSummary,
  type ChatContentRef,
  type ChatConversationDTO,
  type ChatConversationKind,
  type ChatFriendDTO,
  type ChatFriendLookupResult,
  type ChatFriendRequestAction,
  type ChatFriendRequestDTO,
  type ChatFriendRequestStatus,
  type ChatFriendRelationshipState,
  type ChatFriendsOverview,
  type ChatMessageDTO,
  type ChatPeerSummary,
  type ChatReportDTO,
  type ChatReportReason,
  type ChatReportStatus,
} from './chat-types.ts';
export type { ChatFriendsOverview } from './chat-types.ts';
import {
  listTeacherClassesRawLocal,
  type TeacherClassroom,
} from './teacher-portal-db.server.ts';

export class ChatHttpError extends Error {
  status: number;
  retryAfterSec?: number;
  constructor(message: string, status = 400, retryAfterSec?: number) {
    super(message);
    this.name = 'ChatHttpError';
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

interface LocalConversationRecord {
  id: string;
  kind: ChatConversationKind;
  directKey: string | null;
  classId: string | null;
  title: string;
  createdBy: string;
  lastMessageId: string | null;
  lastMessagePreview: string;
  lastMessageSenderId: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface LocalParticipantRecord {
  conversationId: string;
  userId: string;
  memberRole: 'member' | 'teacher' | 'admin';
  lastReadMessageId: string | null;
  lastReadAt: string | null;
  joinedAt: string;
  leftAt: string | null;
}

interface LocalMessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  clientMessageId: string | null;
  contentRef: ChatContentRef | null;
  createdAt: string;
}

interface LocalBlockRecord {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

interface LocalReportRecord {
  id: string;
  reporterId: string;
  reportedUserId: string;
  conversationId: string | null;
  messageId: string | null;
  reason: ChatReportReason;
  note: string;
  status: 'open' | 'reviewed' | 'dismissed';
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

interface LocalFriendRequestRecord {
  id: string;
  pairKey: string;
  requesterId: string;
  addresseeId: string;
  status: ChatFriendRequestStatus;
  note: string;
  createdAt: string;
  respondedAt: string | null;
  updatedAt: string;
}

interface LocalFriendshipRecord {
  pairKey: string;
  userLowId: string;
  userHighId: string;
  createdBy: string;
  createdAt: string;
}

interface LocalChatStoreFile {
  version: number;
  conversations: LocalConversationRecord[];
  participants: LocalParticipantRecord[];
  messages: LocalMessageRecord[];
  blocks: LocalBlockRecord[];
  reports: LocalReportRecord[];
  friendRequests: LocalFriendRequestRecord[];
  friendships: LocalFriendshipRecord[];
}

function getLocalChatDbPath(): string {
  if (process.env.WORDNEST_CHAT_DB_PATH) {
    return path.resolve(process.env.WORDNEST_CHAT_DB_PATH);
  }
  const baseDir =
    process.env.WORDNEST_DATA_DIR || path.join(process.cwd(), '.wordnest-data');
  return path.join(baseDir, 'wordnest-chat-db.json');
}

function isD1ChatMode(): boolean {
  return getStorageMode() === 'cloudflare_d1' && !process.env.WORDNEST_CHAT_DB_PATH;
}

function withLocalChatLock<T>(task: () => Promise<T>): Promise<T> {
  return withPerFileLock(getLocalChatDbPath(), task);
}

async function readLocalChatStore(): Promise<LocalChatStoreFile> {
  const filePath = getLocalChatDbPath();
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalChatStoreFile>;
    return {
      version: 1,
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      participants: Array.isArray(parsed.participants) ? parsed.participants : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : [],
      friendships: Array.isArray(parsed.friendships) ? parsed.friendships : [],
    };
  } catch {
    return {
      version: 1,
      conversations: [],
      participants: [],
      messages: [],
      blocks: [],
      reports: [],
      friendRequests: [],
      friendships: [],
    };
  }
}

async function writeLocalChatStore(store: LocalChatStoreFile): Promise<void> {
  const filePath = getLocalChatDbPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmp, filePath);
}

async function callCloudGatewayChat<T>(
  subPath: string,
  init: RequestInit = {}
): Promise<T> {
  const cloudUrl = getCloudGatewayUrl();
  const bearer = getRequestBearerToken();
  if (!cloudUrl || !bearer) {
    throw new ChatHttpError('Cần đăng nhập trực tuyến để sử dụng Tin nhắn.', 401);
  }
  const res = await fetch(`${cloudUrl}/public/chat${subPath}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${bearer}`,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
    cache: 'no-store',
    signal: init.signal ?? AbortSignal.timeout(12_000),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    const retryAfter = Number(res.headers.get('retry-after') || 0) || undefined;
    throw new ChatHttpError(
      data?.error || 'Không thể kết nối dịch vụ Tin nhắn.',
      res.status,
      retryAfter
    );
  }
  return data;
}

async function callD1ServerChat<T>(
  actorUserId: string,
  subPath: string,
  init: RequestInit = {}
): Promise<T> {
  try {
    return await callD1WorkerJson<T>(`/api/chat${subPath}`, {
      ...init,
      headers: {
        'X-WordNest-Actor-User-Id': actorUserId,
        ...(init.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof CloudGatewayHttpError) {
      const retryAfter = err.retryAfter ? Number(err.retryAfter) || undefined : undefined;
      throw new ChatHttpError(err.message, err.status, retryAfter);
    }
    throw err;
  }
}

function toMemberRole(role: PublicAuthUser['role']): 'member' | 'teacher' | 'admin' {
  if (role === 'admin') return 'admin';
  if (role === 'teacher' || role === 'club_leader') return 'teacher';
  return 'member';
}

function getSharedClassesLocal(
  classes: TeacherClassroom[],
  actorId: string,
  targetId: string
): { allowed: boolean; classNames: string[]; relationLabel: string } {
  const matched: TeacherClassroom[] = [];
  for (const cls of classes) {
    const actorIn =
      cls.ownerUserId === actorId ||
      cls.members.some((m) => m.status === 'active' && m.userId === actorId);
    if (!actorIn) continue;
    const targetIn =
      cls.ownerUserId === targetId ||
      cls.members.some((m) => m.status === 'active' && m.userId === targetId);
    if (!targetIn) continue;
    matched.push(cls);
  }
  if (matched.length === 0) {
    return { allowed: false, classNames: [], relationLabel: '' };
  }
  const classNames = matched.map((c) => c.name);
  const targetOwns = matched.some((c) => c.ownerUserId === targetId);
  const actorOwns = matched.some((c) => c.ownerUserId === actorId);
  const relationLabel = targetOwns
    ? `Giáo viên lớp ${classNames[0]}`
    : actorOwns
      ? `Học viên lớp ${classNames[0]}`
      : `Bạn cùng lớp ${classNames[0]}`;
  return { allowed: true, classNames, relationLabel };
}

function getBlockPairLocal(
  store: LocalChatStoreFile,
  actorId: string,
  peerId: string
): { isBlockedByMe: boolean; isBlockingMe: boolean } {
  let isBlockedByMe = false;
  let isBlockingMe = false;
  for (const b of store.blocks) {
    if (b.blockerId === actorId && b.blockedId === peerId) isBlockedByMe = true;
    if (b.blockerId === peerId && b.blockedId === actorId) isBlockingMe = true;
  }
  return { isBlockedByMe, isBlockingMe };
}

const SAFE_DIRECT_PEER_REASON_CLASS_ENDED =
  'Hai tài khoản hiện không còn kết bạn hoặc chung lớp học/CLB nào nên không thể gửi thêm tin nhắn mới (vẫn xem được lịch sử cũ).';
const SAFE_DIRECT_PEER_REASON_SUPPORT_ENDED =
  'Cuộc trò chuyện hỗ trợ này hiện không còn quản trị viên đang hoạt động.';

function areFriendsLocal(store: LocalChatStoreFile, userA: string, userB: string): boolean {
  const { pairKey } = buildFriendPairKey(userA, userB);
  return store.friendships.some((f) => f.pairKey === pairKey);
}

function clearFriendshipAndPendingLocal(
  store: LocalChatStoreFile,
  userA: string,
  userB: string
): void {
  const { pairKey } = buildFriendPairKey(userA, userB);
  const now = new Date().toISOString();
  store.friendships = store.friendships.filter((f) => f.pairKey !== pairKey);
  for (const r of store.friendRequests) {
    if (r.pairKey === pairKey && r.status === 'pending') {
      r.status = 'cancelled';
      r.respondedAt = now;
      r.updatedAt = now;
    }
  }
}

function checkDirectSendEligibilityLocal(
  store: LocalChatStoreFile,
  classes: TeacherClassroom[],
  conv: LocalConversationRecord,
  actorId: string,
  actorRole: PublicAuthUser['role'],
  peerId: string,
  peerRole: PublicAuthUser['role'],
  peerDisabled: boolean,
  actorUser?: Pick<PublicAuthUser, 'role' | 'adminScopes'> | null
): { allowed: boolean; reason: string | null; relationLabel?: string } {
  if (peerDisabled) {
    return { allowed: false, reason: 'Tài khoản người nhận hiện không còn hoạt động.' };
  }
  const hasActiveAdmin = actorRole === 'admin' || peerRole === 'admin';
  if (conv.kind === 'support') {
    if (!hasActiveAdmin) {
      return { allowed: false, reason: SAFE_DIRECT_PEER_REASON_SUPPORT_ENDED };
    }
    return {
      allowed: true,
      reason: null,
      relationLabel: peerRole === 'admin' ? 'Hỗ trợ WordNest' : 'Hỗ trợ tài khoản',
    };
  }
  if (conv.kind === 'direct') {
    if (hasActiveAdmin) {
      return { allowed: true, reason: null, relationLabel: 'Hỗ trợ WordNest' };
    }
    if (areFriendsLocal(store, actorId, peerId)) {
      return { allowed: true, reason: null, relationLabel: 'Bạn bè trên WordNest' };
    }
    const rel = getSharedClassesLocal(classes, actorId, peerId);
    if (!rel.allowed) {
      return {
        allowed: false,
        reason: SAFE_DIRECT_PEER_REASON_CLASS_ENDED,
        relationLabel: 'Đã ngừng kết nối',
      };
    }
    return { allowed: true, reason: null, relationLabel: rel.relationLabel };
  }
  if (conv.kind === 'class_group' && conv.classId) {
    if (actorRole === 'admin' && (!actorUser || hasAdminScope(actorUser, 'class_ops'))) {
      return { allowed: true, reason: null };
    }
    const cls = classes.find((c) => c.id === conv.classId);
    const inClass = Boolean(
      cls &&
        (cls.ownerUserId === actorId ||
          cls.members.some((m) => m.status === 'active' && m.userId === actorId))
    );
    if (!inClass) {
      return {
        allowed: false,
        reason: 'Bạn không còn là thành viên hoạt động của lớp học này.',
      };
    }
  }
  return { allowed: true, reason: null };
}

function hasClassGroupReadAccessLocal(
  classes: TeacherClassroom[],
  conv: LocalConversationRecord,
  actorId: string,
  actorRole: PublicAuthUser['role'],
  actorUser?: Pick<PublicAuthUser, 'role' | 'adminScopes'> | null
): boolean {
  if (conv.kind !== 'class_group' || !conv.classId) return true;
  if (actorRole === 'admin') {
    if (!actorUser || hasAdminScope(actorUser, 'class_ops')) return true;
  }
  const cls = classes.find((c) => c.id === conv.classId);
  return Boolean(
    cls &&
      (cls.ownerUserId === actorId ||
        cls.members.some((m) => m.status === 'active' && m.userId === actorId))
  );
}

function hydrateConversationLocal(
  store: LocalChatStoreFile,
  conv: LocalConversationRecord,
  actorPart: LocalParticipantRecord,
  actorId: string,
  actorRole: PublicAuthUser['role'],
  usersById: Map<string, PublicAuthUser>,
  classes: TeacherClassroom[]
): ChatConversationDTO {
  const activeParts = store.participants.filter(
    (p) => p.conversationId === conv.id && !p.leftAt
  );
  const peerPart =
    conv.kind === 'class_group'
      ? null
      : activeParts.find((p) => p.userId !== actorId) || null;

  let peer: ChatPeerSummary | null = null;
  let isBlockedByMe = false;
  let isBlockingMe = false;
  let peerDisabled = false;
  let canSend = true;
  let cannotSendReason: string | null = null;

  if (conv.kind === 'class_group') {
    const allowed = hasClassGroupReadAccessLocal(
      classes,
      conv,
      actorId,
      actorRole,
      usersById.get(actorId) || null
    );
    canSend = allowed;
    cannotSendReason = allowed ? null : 'Bạn không còn là thành viên hoạt động của lớp học này.';
  } else if (peerPart) {
    const peerUser = usersById.get(peerPart.userId);
    peerDisabled = !peerUser || peerUser.disabled;
    const blockPair = getBlockPairLocal(store, actorId, peerPart.userId);
    isBlockedByMe = blockPair.isBlockedByMe;
    isBlockingMe = blockPair.isBlockingMe;
    const peerRole = peerUser?.role || 'learner';
    let relationLabel =
      conv.kind === 'support'
        ? peerRole === 'admin'
          ? 'Hỗ trợ WordNest'
          : 'Hỗ trợ tài khoản'
        : formatRoleBadgeLabel(peerRole);

    if (isBlockedByMe) {
      canSend = false;
      cannotSendReason = 'Bạn đang chặn tài khoản này. Bấm "Bỏ chặn" ở góc trên để nhắn lại.';
    } else if (isBlockingMe) {
      canSend = false;
      cannotSendReason = 'Hiện không thể gửi tin nhắn vào cuộc trò chuyện này.';
    } else {
      const elig = checkDirectSendEligibilityLocal(
        store,
        classes,
        conv,
        actorId,
        actorRole,
        peerPart.userId,
        peerRole,
        peerDisabled,
        usersById.get(actorId) || null
      );
      canSend = elig.allowed;
      cannotSendReason = elig.reason;
      if (elig.relationLabel) relationLabel = elig.relationLabel;
    }

    // Never leak `isBlockingMe: true` in external JSON so blocked users cannot probe block state
    peer = {
      id: peerPart.userId,
      username: peerUser?.username || 'user',
      displayName: peerUser?.displayName || peerUser?.username || 'Thành viên WordNest',
      role: peerRole,
      clubName: peerUser?.clubName || null,
      relationLabel,
      isBlockedByMe,
      isBlockingMe: false,
    };
  } else if (conv.kind === 'direct' || conv.kind === 'support') {
    canSend = false;
    cannotSendReason = 'Tài khoản người nhận hiện không còn hoạt động.';
  }

  let unreadCount = 0;
  for (const m of store.messages) {
    if (m.conversationId !== conv.id) continue;
    if (m.senderId === actorId) continue;
    if (!actorPart.lastReadAt || m.createdAt > actorPart.lastReadAt) {
      unreadCount += 1;
    }
  }

  const lastSenderUser = conv.lastMessageSenderId
    ? usersById.get(conv.lastMessageSenderId)
    : undefined;

  const title =
    conv.kind === 'class_group' && conv.title
      ? conv.title
      : peer?.displayName || conv.title || 'Cuộc trò chuyện';

  return {
    id: conv.id,
    kind: conv.kind,
    title,
    classId: conv.classId,
    peer,
    lastMessage:
      conv.lastMessageId && conv.lastMessageAt
        ? {
            id: conv.lastMessageId,
            senderId: conv.lastMessageSenderId || '',
            senderDisplayName: lastSenderUser?.displayName || 'Thành viên',
            body: conv.lastMessagePreview,
            createdAt: conv.lastMessageAt,
          }
        : null,
    unreadCount,
    lastReadAt: actorPart.lastReadAt,
    peerLastReadAt: peerPart?.lastReadAt || null,
    isBlockedByMe,
    isBlockingMe: false,
    canSend,
    cannotSendReason,
    updatedAt: conv.updatedAt,
    createdAt: conv.createdAt,
  };
}

async function buildUsersMapLocal(): Promise<Map<string, PublicAuthUser>> {
  const all = await dbListUsers();
  const map = new Map<string, PublicAuthUser>();
  for (const u of all) {
    map.set(u.id, {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      ...(Array.isArray(u.adminScopes) ? { adminScopes: u.adminScopes } : {}),
      disabled: Boolean(u.disabled),
      mustChangePassword: Boolean(u.mustChangePassword),
      totpEnabled: Boolean(u.totpEnabled),
      totpRecoveryCount: Array.isArray(u.totpRecoveryHashes) ? u.totpRecoveryHashes.length : 0,
      email: u.email || null,
      emailVerified: Boolean(u.emailVerified),
      googleSub: u.googleSub || null,
      planTier: u.planTier || 'free',
      planExpiresAt: u.planExpiresAt || null,
      clubName: u.clubName || null,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
      lastLoginAt: u.lastLoginAt || null,
    });
  }
  return map;
}

// ═════════════════════════════════════════════════════════════════════════════
// PUBLIC SERVER API FACADE (AUTO-ROUTES CLOUD GATEWAY / D1 / LOCAL FILE)
// ═════════════════════════════════════════════════════════════════════════════

export async function chatListEligibleContacts(
  actor: PublicAuthUser
): Promise<{
  contacts: ChatPeerSummary[];
  blockedUsers: ChatBlockEntry[];
  classRooms: ChatClassRoomSummary[];
}> {
  if (isCloudGatewayMode()) {
    const res = await callCloudGatewayChat<{
      contacts: ChatPeerSummary[];
      blockedUsers: ChatBlockEntry[];
      classRooms?: ChatClassRoomSummary[];
    }>('/contacts', { method: 'GET' });
    return { ...res, classRooms: Array.isArray(res.classRooms) ? res.classRooms : [] };
  }
  if (isD1ChatMode()) {
    const res = await callD1ServerChat<{
      contacts: ChatPeerSummary[];
      blockedUsers: ChatBlockEntry[];
      classRooms?: ChatClassRoomSummary[];
    }>(actor.id, '/contacts', { method: 'GET' });
    return { ...res, classRooms: Array.isArray(res.classRooms) ? res.classRooms : [] };
  }

  const [store, usersById, classes] = await Promise.all([
    readLocalChatStore(),
    buildUsersMapLocal(),
    listTeacherClassesRawLocal(),
  ]);

  const blockedByMe = new Set<string>();
  const blockedUsers: ChatBlockEntry[] = [];
  for (const b of store.blocks) {
    if (b.blockerId === actor.id) {
      blockedByMe.add(b.blockedId);
      const u = usersById.get(b.blockedId);
      if (u) {
        blockedUsers.push({
          blockedUserId: u.id,
          username: u.username,
          displayName: u.displayName,
          role: u.role,
          createdAt: b.createdAt,
        });
      }
    }
  }

  const contactMap = new Map<string, ChatPeerSummary>();
  const upsert = (u: PublicAuthUser, relationLabel: string, className?: string) => {
    if (u.id === actor.id || u.disabled) return;
    const existing = contactMap.get(u.id);
    if (existing) {
      if (className && !existing.classNames?.includes(className)) {
        existing.classNames = [...(existing.classNames || []), className];
      }
      return;
    }
    contactMap.set(u.id, {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      clubName: u.clubName,
      relationLabel,
      ...(className ? { classNames: [className] } : {}),
      isBlockedByMe: blockedByMe.has(u.id),
      isBlockingMe: false,
    });
  };

  if (hasAdminScope(actor, ['support', 'class_ops', 'content_ops'])) {
    for (const u of usersById.values()) {
      upsert(u, formatRoleBadgeLabel(u.role));
    }
  } else {
    // 1. Primary active Admin
    const admins = Array.from(usersById.values())
      .filter((u) => u.role === 'admin' && !u.disabled && u.id !== actor.id)
      .sort((a, b) => (a.id === 'usr_admin' ? -1 : b.id === 'usr_admin' ? 1 : a.createdAt.localeCompare(b.createdAt)));
    if (admins[0]) {
      upsert(admins[0], 'Hỗ trợ kỹ thuật & học tập WordNest');
    }

    // 1b. Accepted direct friends
    for (const f of store.friendships) {
      const friendId =
        f.userLowId === actor.id
          ? f.userHighId
          : f.userHighId === actor.id
            ? f.userLowId
            : null;
      if (!friendId) continue;
      const friendUser = usersById.get(friendId);
      if (friendUser) upsert(friendUser, 'Bạn bè trên WordNest');
    }

    // 2. Shared classes
    for (const cls of classes) {
      const actorOwns = cls.ownerUserId === actor.id;
      const actorMember = cls.members.some(
        (m) => m.status === 'active' && m.userId === actor.id
      );
      if (!actorOwns && !actorMember) continue;

      if (actorMember && cls.ownerUserId && cls.ownerUserId !== actor.id) {
        const owner = usersById.get(cls.ownerUserId);
        if (owner) upsert(owner, `Giáo viên lớp ${cls.name}`, cls.name);
      }

      for (const m of cls.members) {
        if (m.status !== 'active' || !m.userId || m.userId === actor.id) continue;
        const memberUser = usersById.get(m.userId);
        if (!memberUser) continue;
        upsert(
          memberUser,
          actorOwns ? `Học viên lớp ${cls.name}` : `Bạn cùng lớp ${cls.name}`,
          cls.name
        );
      }
    }
  }

  const classRooms: ChatClassRoomSummary[] = classes
    .filter(
      (cls) =>
        hasAdminScope(actor, 'class_ops') ||
        cls.ownerUserId === actor.id ||
        cls.members.some((m) => m.status === 'active' && m.userId === actor.id)
    )
    .map((cls) => {
      const existingConv = store.conversations.find(
        (c) => c.kind === 'class_group' && c.classId === cls.id
      );
      return {
        classId: cls.id,
        className: cls.name,
        clubName: cls.clubName || cls.name,
        ownerName: cls.ownerName || 'Giáo viên',
        memberCount: cls.members.filter((m) => m.status === 'active').length,
        conversationId: existingConv?.id || null,
      };
    });

  return {
    contacts: Array.from(contactMap.values()),
    blockedUsers,
    classRooms,
  };
}

export async function chatListConversations(
  actor: PublicAuthUser,
  options?: { summaryOnly?: boolean }
): Promise<{
  conversations: ChatConversationDTO[];
  totalUnread: number;
  pendingFriendRequests: number;
}> {
  const qs = options?.summaryOnly ? '?summaryOnly=1' : '';
  if (isCloudGatewayMode()) {
    const res = await callCloudGatewayChat<{
      conversations: ChatConversationDTO[];
      totalUnread: number;
      pendingFriendRequests?: number;
    }>(`/conversations${qs}`, { method: 'GET' });
    return { ...res, pendingFriendRequests: Number(res.pendingFriendRequests || 0) };
  }
  if (isD1ChatMode()) {
    const res = await callD1ServerChat<{
      conversations: ChatConversationDTO[];
      totalUnread: number;
      pendingFriendRequests?: number;
    }>(actor.id, `/conversations${qs}`, { method: 'GET' });
    return { ...res, pendingFriendRequests: Number(res.pendingFriendRequests || 0) };
  }

  const [store, usersById, classes] = await Promise.all([
    readLocalChatStore(),
    buildUsersMapLocal(),
    listTeacherClassesRawLocal(),
  ]);
  const actorParts = store.participants.filter((p) => p.userId === actor.id && !p.leftAt);
  const convById = new Map(store.conversations.map((c) => [c.id, c]));

  const items: ChatConversationDTO[] = [];
  let totalUnread = 0;

  for (const part of actorParts) {
    const conv = convById.get(part.conversationId);
    if (!conv) continue;
    if (!hasClassGroupReadAccessLocal(classes, conv, actor.id, actor.role, actor)) continue;
    const dto = hydrateConversationLocal(
      store,
      conv,
      part,
      actor.id,
      actor.role,
      usersById,
      classes
    );
    totalUnread += dto.unreadCount;
    if (!options?.summaryOnly) {
      items.push(dto);
    }
  }

  items.sort((a, b) => {
    const aTime = a.lastMessage?.createdAt || a.updatedAt;
    const bTime = b.lastMessage?.createdAt || b.updatedAt;
    return bTime.localeCompare(aTime);
  });

  const pendingFriendRequests = store.friendRequests.filter((r) => {
    if (r.status !== 'pending' || r.addresseeId !== actor.id) return false;
    const peer = usersById.get(r.requesterId);
    if (!peer || peer.disabled) return false;
    const blocks = getBlockPairLocal(store, actor.id, r.requesterId);
    return !blocks.isBlockedByMe && !blocks.isBlockingMe;
  }).length;

  return {
    conversations: items.slice(0, CHAT_LIMITS.MAX_CONVERSATIONS_LIST),
    totalUnread,
    pendingFriendRequests,
  };
}

export async function chatOpenOrCreateConversation(
  actor: PublicAuthUser,
  params: { targetUserId?: string; support?: boolean; kind?: 'class_group'; classId?: string }
): Promise<{ conversation: ChatConversationDTO; created: boolean }> {
  if (isCloudGatewayMode()) {
    return callCloudGatewayChat<{ conversation: ChatConversationDTO; created: boolean }>(
      '/conversations',
      { method: 'POST', body: JSON.stringify(params) }
    );
  }
  if (isD1ChatMode()) {
    return callD1ServerChat<{ conversation: ChatConversationDTO; created: boolean }>(
      actor.id,
      '/conversations',
      { method: 'POST', body: JSON.stringify(params) }
    );
  }

  return withLocalChatLock(async () => {
    const [store, usersById, classes] = await Promise.all([
      readLocalChatStore(),
      buildUsersMapLocal(),
      listTeacherClassesRawLocal(),
    ]);

    if (params.kind === 'class_group' || (typeof params.classId === 'string' && params.classId.trim())) {
      const classId = String(params.classId || '').trim();
      if (!classId) {
        throw new ChatHttpError('Thiếu mã lớp học để mở phòng chat nhóm.', 400);
      }
      const cls = classes.find((c) => c.id === classId);
      if (!cls) {
        throw new ChatHttpError('Không tìm thấy lớp học này.', 404);
      }
      const isAuthorized =
        hasAdminScope(actor, 'class_ops') ||
        cls.ownerUserId === actor.id ||
        cls.members.some((m) => m.status === 'active' && m.userId === actor.id);
      if (!isAuthorized) {
        throw new ChatHttpError(
          'Bạn cần xác nhận tham gia lớp học trước khi vào phòng chat nhóm của lớp.',
          403
        );
      }

      const directKey = `class_group:${classId}`;
      const roomTitle = `Lớp ${cls.name}`.slice(0, 100);
      const now = new Date().toISOString();
      const existing = store.conversations.find((c) => c.directKey === directKey);
      if (existing) {
        let actorPart = store.participants.find(
          (p) => p.conversationId === existing.id && p.userId === actor.id
        );
        if (!actorPart) {
          actorPart = {
            conversationId: existing.id,
            userId: actor.id,
            memberRole: toMemberRole(actor.role),
            lastReadMessageId: null,
            lastReadAt: now,
            joinedAt: now,
            leftAt: null,
          };
          store.participants.push(actorPart);
          await writeLocalChatStore(store);
        } else if (actorPart.leftAt) {
          actorPart.leftAt = null;
          await writeLocalChatStore(store);
        }
        return {
          conversation: hydrateConversationLocal(
            store,
            existing,
            actorPart,
            actor.id,
            actor.role,
            usersById,
            classes
          ),
          created: false,
        };
      }

      const convId = `conv_${crypto.randomBytes(8).toString('hex')}`;
      const conv: LocalConversationRecord = {
        id: convId,
        kind: 'class_group',
        directKey,
        classId,
        title: roomTitle,
        createdBy: actor.id,
        lastMessageId: null,
        lastMessagePreview: '',
        lastMessageSenderId: null,
        lastMessageAt: null,
        createdAt: now,
        updatedAt: now,
      };
      const participantIds = new Map<string, LocalParticipantRecord['memberRole']>();
      participantIds.set(actor.id, toMemberRole(actor.role));
      if (cls.ownerUserId && usersById.has(cls.ownerUserId)) {
        const ownerUser = usersById.get(cls.ownerUserId)!;
        if (!ownerUser.disabled) {
          participantIds.set(ownerUser.id, toMemberRole(ownerUser.role));
        }
      }
      for (const m of cls.members) {
        if (m.status !== 'active' || !m.userId) continue;
        const memberUser = usersById.get(m.userId);
        if (memberUser && !memberUser.disabled && !participantIds.has(memberUser.id)) {
          participantIds.set(memberUser.id, toMemberRole(memberUser.role));
        }
      }

      let actorPart!: LocalParticipantRecord;
      store.conversations.push(conv);
      for (const [uid, mRole] of participantIds.entries()) {
        const rec: LocalParticipantRecord = {
          conversationId: convId,
          userId: uid,
          memberRole: mRole,
          lastReadMessageId: null,
          lastReadAt: uid === actor.id ? now : null,
          joinedAt: now,
          leftAt: null,
        };
        if (uid === actor.id) actorPart = rec;
        store.participants.push(rec);
      }
      await writeLocalChatStore(store);

      return {
        conversation: hydrateConversationLocal(
          store,
          conv,
          actorPart,
          actor.id,
          actor.role,
          usersById,
          classes
        ),
        created: true,
      };
    }

    let target: PublicAuthUser | undefined;
    const hasSupportChatPrivilege = (u: Pick<PublicAuthUser, 'role' | 'adminScopes'>) =>
      u.role === 'admin' && hasAdminScope(u, ['support', 'class_ops', 'content_ops']);
    if (params.support) {
      const admins = Array.from(usersById.values())
        .filter((u) => hasSupportChatPrivilege(u) && !u.disabled && u.id !== actor.id)
        .sort((a, b) =>
          a.id === 'usr_admin' ? -1 : b.id === 'usr_admin' ? 1 : a.createdAt.localeCompare(b.createdAt)
        );
      target = admins[0];
      if (!target) {
        throw new ChatHttpError(
          'Hiện chưa có tài khoản Quản trị viên hoạt động để tiếp nhận hỗ trợ.',
          404
        );
      }
    } else {
      const targetId = String(params.targetUserId || '').trim();
      if (!targetId) {
        throw new ChatHttpError('Thiếu thông tin người nhận.', 400);
      }
      if (targetId === actor.id) {
        throw new ChatHttpError('Bạn không thể tự tạo cuộc trò chuyện với chính mình.', 400);
      }
      target = usersById.get(targetId);
      if (!target || target.disabled) {
        throw new ChatHttpError('Không tìm thấy tài khoản người nhận đang hoạt động.', 404);
      }
    }

    const isSupport = hasSupportChatPrivilege(actor) || hasSupportChatPrivilege(target);
    const kind: 'direct' | 'support' = isSupport ? 'support' : 'direct';

    if (!isSupport) {
      const isFriend = areFriendsLocal(store, actor.id, target.id);
      const rel = isFriend ? { allowed: true } : getSharedClassesLocal(classes, actor.id, target.id);
      if (!rel.allowed) {
        throw new ChatHttpError(
          'Bạn chỉ có thể nhắn riêng sau khi hai bên đã kết bạn, học cùng lớp/CLB hoặc nhắn Hỗ trợ Admin.',
          403
        );
      }
    }

    const directKey = buildDirectConversationKey(kind, actor.id, target.id);
    const existing = store.conversations.find((c) => c.directKey === directKey);
    if (existing) {
      const actorPart = store.participants.find(
        (p) => p.conversationId === existing.id && p.userId === actor.id && !p.leftAt
      );
      if (!actorPart) {
        throw new ChatHttpError('Bạn không phải thành viên của cuộc trò chuyện này.', 403);
      }
      return {
        conversation: hydrateConversationLocal(
          store,
          existing,
          actorPart,
          actor.id,
          actor.role,
          usersById,
          classes
        ),
        created: false,
      };
    }

    const blocks = getBlockPairLocal(store, actor.id, target.id);
    if (blocks.isBlockedByMe) {
      throw new ChatHttpError(
        'Bạn đang chặn người dùng này. Hãy bỏ chặn nếu muốn nhắn tin lại.',
        403
      );
    }
    if (blocks.isBlockingMe) {
      throw new ChatHttpError(
        'Không thể tạo cuộc trò chuyện với người dùng này vào lúc này.',
        403
      );
    }

    const now = new Date().toISOString();
    const convId = `conv_${crypto.randomBytes(8).toString('hex')}`;
    const conv: LocalConversationRecord = {
      id: convId,
      kind,
      directKey,
      classId: null,
      title: '',
      createdBy: actor.id,
      lastMessageId: null,
      lastMessagePreview: '',
      lastMessageSenderId: null,
      lastMessageAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const actorPart: LocalParticipantRecord = {
      conversationId: convId,
      userId: actor.id,
      memberRole: toMemberRole(actor.role),
      lastReadMessageId: null,
      lastReadAt: now,
      joinedAt: now,
      leftAt: null,
    };
    const targetPart: LocalParticipantRecord = {
      conversationId: convId,
      userId: target.id,
      memberRole: toMemberRole(target.role),
      lastReadMessageId: null,
      lastReadAt: null,
      joinedAt: now,
      leftAt: null,
    };

    store.conversations.push(conv);
    store.participants.push(actorPart, targetPart);
    await writeLocalChatStore(store);

    return {
      conversation: hydrateConversationLocal(
        store,
        conv,
        actorPart,
        actor.id,
        actor.role,
        usersById,
        classes
      ),
      created: true,
    };
  });
}

export async function chatListMessages(
  actor: PublicAuthUser,
  conversationId: string,
  params?: { afterCreatedAt?: string; afterId?: string; beforeCreatedAt?: string; limit?: number }
): Promise<{
  messages: ChatMessageDTO[];
  conversation: ChatConversationDTO;
  hasMoreOlder: boolean;
}> {
  const qs = new URLSearchParams();
  if (params?.afterCreatedAt) qs.set('afterCreatedAt', params.afterCreatedAt);
  if (params?.afterId) qs.set('afterId', params.afterId);
  if (params?.beforeCreatedAt) qs.set('beforeCreatedAt', params.beforeCreatedAt);
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const pathUrl = `/conversations/${encodeURIComponent(conversationId)}/messages${suffix}`;

  if (isCloudGatewayMode()) {
    return callCloudGatewayChat(pathUrl, { method: 'GET' });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(actor.id, pathUrl, { method: 'GET' });
  }

  const [store, usersById, classes] = await Promise.all([
    readLocalChatStore(),
    buildUsersMapLocal(),
    listTeacherClassesRawLocal(),
  ]);
  const actorPart = store.participants.find(
    (p) => p.conversationId === conversationId && p.userId === actor.id && !p.leftAt
  );
  if (!actorPart) {
    throw new ChatHttpError('Bạn không có quyền xem cuộc trò chuyện này.', 403);
  }
  const conv = store.conversations.find((c) => c.id === conversationId);
  if (!conv) {
    throw new ChatHttpError('Không tìm thấy cuộc trò chuyện.', 404);
  }
  if (!hasClassGroupReadAccessLocal(classes, conv, actor.id, actor.role, actor)) {
    throw new ChatHttpError('Bạn không còn là thành viên hoạt động của lớp học này.', 403);
  }

  const limit = Math.max(
    1,
    Math.min(CHAT_LIMITS.MAX_MESSAGES_PAGE, Number(params?.limit || CHAT_LIMITS.DEFAULT_MESSAGES_PAGE))
  );

  const allConvMsgs = store.messages
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  let selected: LocalMessageRecord[] = [];
  let hasMoreOlder = false;

  if (params?.afterCreatedAt) {
    const afterAt = params.afterCreatedAt;
    const afterId = params.afterId || '';
    selected = allConvMsgs
      .filter((m) => m.createdAt > afterAt || (m.createdAt === afterAt && m.id > afterId))
      .slice(0, limit);
  } else if (params?.beforeCreatedAt) {
    const older = allConvMsgs.filter((m) => m.createdAt < params.beforeCreatedAt!);
    hasMoreOlder = older.length > limit;
    selected = older.slice(-limit);
  } else {
    hasMoreOlder = allConvMsgs.length > limit;
    selected = allConvMsgs.slice(-limit);
  }

  const messages: ChatMessageDTO[] = selected.map((m) => {
    const sender = usersById.get(m.senderId);
    return {
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderDisplayName: sender?.displayName || sender?.username || 'Thành viên WordNest',
      senderRole: sender?.role || 'learner',
      body: m.body,
      clientMessageId: m.clientMessageId,
      contentRef: m.contentRef ? sanitizeChatContentRef(m.contentRef) : null,
      createdAt: m.createdAt,
    };
  });

  return {
    messages,
    conversation: hydrateConversationLocal(
      store,
      conv,
      actorPart,
      actor.id,
      actor.role,
      usersById,
      classes
    ),
    hasMoreOlder,
  };
}

export async function chatSendMessage(
  actor: PublicAuthUser,
  conversationId: string,
  payload: { body: unknown; clientMessageId?: unknown; contentRef?: unknown }
): Promise<{ message: ChatMessageDTO; deduplicated: boolean }> {
  // Validate eagerly before hopping across network or acquiring file lock
  const bodyCheck = sanitizeChatMessageBody(payload.body);
  if (!bodyCheck.ok) {
    throw new ChatHttpError(bodyCheck.error, 400);
  }
  const clientMessageId = sanitizeClientMessageId(payload.clientMessageId);
  const contentRef = payload.contentRef ? sanitizeChatContentRef(payload.contentRef) : null;
  if (payload.contentRef !== undefined && payload.contentRef !== null && !contentRef) {
    throw new ChatHttpError('Đính kèm nội dung học không hợp lệ.', 400);
  }

  const reqBody = JSON.stringify({
    body: bodyCheck.text,
    ...(clientMessageId ? { clientMessageId } : {}),
    ...(contentRef ? { contentRef } : {}),
  });
  const pathUrl = `/conversations/${encodeURIComponent(conversationId)}/messages`;

  if (isCloudGatewayMode()) {
    return callCloudGatewayChat(pathUrl, { method: 'POST', body: reqBody });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(actor.id, pathUrl, { method: 'POST', body: reqBody });
  }

  return withLocalChatLock(async () => {
    const [store, usersById, classes] = await Promise.all([
      readLocalChatStore(),
      buildUsersMapLocal(),
      listTeacherClassesRawLocal(),
    ]);
    const actorPart = store.participants.find(
      (p) => p.conversationId === conversationId && p.userId === actor.id && !p.leftAt
    );
    if (!actorPart) {
      throw new ChatHttpError('Bạn không có quyền gửi tin vào cuộc trò chuyện này.', 403);
    }
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      throw new ChatHttpError('Không tìm thấy cuộc trò chuyện.', 404);
    }

    // Idempotent duplicate check
    if (clientMessageId) {
      const existing = store.messages.find(
        (m) =>
          m.conversationId === conversationId &&
          m.senderId === actor.id &&
          m.clientMessageId === clientMessageId
      );
      if (existing) {
        return {
          deduplicated: true,
          message: {
            id: existing.id,
            conversationId: existing.conversationId,
            senderId: existing.senderId,
            senderDisplayName: actor.displayName,
            senderRole: actor.role,
            body: existing.body,
            clientMessageId: existing.clientMessageId,
            contentRef: existing.contentRef,
            createdAt: existing.createdAt,
          },
        };
      }
    }

    if (conv.kind === 'direct' || conv.kind === 'support') {
      const peerPart = store.participants.find(
        (p) => p.conversationId === conversationId && p.userId !== actor.id && !p.leftAt
      );
      const peerUser = peerPart ? usersById.get(peerPart.userId) : undefined;
      if (!peerPart || !peerUser) {
        throw new ChatHttpError('Tài khoản người nhận hiện không còn hoạt động.', 403);
      }
      const blocks = getBlockPairLocal(store, actor.id, peerPart.userId);
      if (blocks.isBlockedByMe) {
        throw new ChatHttpError(
          'Bạn đã chặn người dùng này. Hãy bỏ chặn để tiếp tục gửi tin.',
          403
        );
      }
      if (blocks.isBlockingMe) {
        throw new ChatHttpError(
          'Bạn không thể gửi tin nhắn vào cuộc trò chuyện này vào lúc này.',
          403
        );
      }
      const elig = checkDirectSendEligibilityLocal(
        store,
        classes,
        conv,
        actor.id,
        actor.role,
        peerPart.userId,
        peerUser.role,
        peerUser.disabled,
        actor
      );
      if (!elig.allowed) {
        throw new ChatHttpError(
          elig.reason || 'Bạn không còn quyền gửi tin trong cuộc trò chuyện này.',
          403
        );
      }
    } else if (conv.kind === 'class_group') {
      if (!hasClassGroupReadAccessLocal(classes, conv, actor.id, actor.role, actor)) {
        throw new ChatHttpError('Bạn không còn là thành viên hoạt động của lớp học này.', 403);
      }
    }

    const now = new Date().toISOString();
    const msgId = `msg_${crypto.randomBytes(9).toString('hex')}`;
    const msg: LocalMessageRecord = {
      id: msgId,
      conversationId,
      senderId: actor.id,
      body: bodyCheck.text,
      clientMessageId,
      contentRef,
      createdAt: now,
    };
    store.messages.push(msg);

    conv.lastMessageId = msgId;
    conv.lastMessagePreview = buildMessagePreview(bodyCheck.text, contentRef);
    conv.lastMessageSenderId = actor.id;
    conv.lastMessageAt = now;
    conv.updatedAt = now;

    actorPart.lastReadMessageId = msgId;
    actorPart.lastReadAt = now;

    // Auto-reply from Admin Support when a non-admin messages an admin/support thread
    // and that admin has not replied within the cooldown window (6h).
    if (actor.role !== 'admin' && (conv.kind === 'support' || conv.kind === 'direct')) {
      try {
        const adminParticipant = store.participants.find((p) => {
          if (p.conversationId !== conversationId || p.userId === actor.id || p.leftAt) return false;
          const u = usersById.get(p.userId);
          return Boolean(u && u.role === 'admin' && !u.disabled);
        });
        if (adminParticipant) {
          const cutoffMs = Date.now() - CHAT_LIMITS.ADMIN_AUTO_REPLY_COOLDOWN_MS;
          const hasRecentAdminReply = store.messages.some((m) => {
            if (m.conversationId !== conversationId || m.senderId !== adminParticipant.userId) {
              return false;
            }
            const ts = Date.parse(m.createdAt);
            return Number.isFinite(ts) && ts >= cutoffMs;
          });
          if (!hasRecentAdminReply) {
            const autoReplyAt = new Date(Math.max(Date.now() + 1, Date.parse(now) + 1)).toISOString();
            const autoReplyId = `msg_${crypto.randomBytes(9).toString('hex')}`;
            const autoReplyMsg: LocalMessageRecord = {
              id: autoReplyId,
              conversationId,
              senderId: adminParticipant.userId,
              body: DEFAULT_ADMIN_AUTO_REPLY_BODY,
              clientMessageId: `auto_reply_${msgId}`,
              contentRef: null,
              createdAt: autoReplyAt,
            };
            store.messages.push(autoReplyMsg);
            conv.lastMessageId = autoReplyId;
            conv.lastMessagePreview = buildMessagePreview(DEFAULT_ADMIN_AUTO_REPLY_BODY, null);
            conv.lastMessageSenderId = adminParticipant.userId;
            conv.lastMessageAt = autoReplyAt;
            conv.updatedAt = autoReplyAt;
          }
        }
      } catch {
        // Auto-reply must never fail the user's message send
      }
    }

    await writeLocalChatStore(store);

    return {
      deduplicated: false,
      message: {
        id: msgId,
        conversationId,
        senderId: actor.id,
        senderDisplayName: actor.displayName,
        senderRole: actor.role,
        body: msg.body,
        clientMessageId: msg.clientMessageId,
        contentRef: msg.contentRef,
        createdAt: now,
      },
    };
  });
}

export async function chatMarkConversationRead(
  actor: PublicAuthUser,
  conversationId: string,
  messageId?: string
): Promise<{ lastReadAt: string; lastReadMessageId: string | null }> {
  const pathUrl = `/conversations/${encodeURIComponent(conversationId)}/read`;
  const reqBody = JSON.stringify(messageId ? { messageId } : {});
  if (isCloudGatewayMode()) {
    return callCloudGatewayChat(pathUrl, { method: 'POST', body: reqBody });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(actor.id, pathUrl, { method: 'POST', body: reqBody });
  }

  return withLocalChatLock(async () => {
    const [store, classes] = await Promise.all([
      readLocalChatStore(),
      listTeacherClassesRawLocal(),
    ]);
    const actorPart = store.participants.find(
      (p) => p.conversationId === conversationId && p.userId === actor.id && !p.leftAt
    );
    if (!actorPart) {
      throw new ChatHttpError('Bạn không có quyền cập nhật cuộc trò chuyện này.', 403);
    }
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      throw new ChatHttpError('Không tìm thấy cuộc trò chuyện.', 404);
    }
    if (!hasClassGroupReadAccessLocal(classes, conv, actor.id, actor.role, actor)) {
      throw new ChatHttpError('Bạn không còn là thành viên hoạt động của lớp học này.', 403);
    }

    const convMsgs = store.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

    const targetMsg = messageId
      ? convMsgs.find((m) => m.id === messageId) || convMsgs[convMsgs.length - 1]
      : convMsgs[convMsgs.length - 1];

    const nextReadAt = targetMsg?.createdAt || new Date().toISOString();
    const nextReadId = targetMsg?.id || actorPart.lastReadMessageId || null;

    if (
      actorPart.lastReadAt &&
      (actorPart.lastReadAt > nextReadAt ||
        (actorPart.lastReadAt === nextReadAt &&
          (!nextReadId ||
            (actorPart.lastReadMessageId !== null && actorPart.lastReadMessageId >= nextReadId))))
    ) {
      return {
        lastReadAt: actorPart.lastReadAt,
        lastReadMessageId: actorPart.lastReadMessageId,
      };
    }

    actorPart.lastReadAt = nextReadAt;
    actorPart.lastReadMessageId = nextReadId;
    await writeLocalChatStore(store);
    return { lastReadAt: nextReadAt, lastReadMessageId: nextReadId };
  });
}

export async function chatSetUserBlock(
  actor: PublicAuthUser,
  targetUserId: string,
  blocked: boolean
): Promise<{ ok: true }> {
  const cleanTarget = String(targetUserId || '').trim();
  if (!cleanTarget || cleanTarget === actor.id) {
    throw new ChatHttpError('Tài khoản mục tiêu không hợp lệ.', 400);
  }

  const reqBody = JSON.stringify({ targetUserId: cleanTarget });
  const method = blocked ? 'POST' : 'DELETE';
  if (isCloudGatewayMode()) {
    await callCloudGatewayChat('/blocks', { method, body: reqBody });
    return { ok: true };
  }
  if (isD1ChatMode()) {
    await callD1ServerChat(actor.id, '/blocks', { method, body: reqBody });
    return { ok: true };
  }

  return withLocalChatLock(async () => {
    const [store, classes] = await Promise.all([
      readLocalChatStore(),
      listTeacherClassesRawLocal(),
    ]);
    if (blocked) {
      const target = await dbFindUserById(cleanTarget);
      if (!target) {
        if (actor.role === 'admin') {
          throw new ChatHttpError('Không tìm thấy người dùng.', 404);
        }
        throw new ChatHttpError(
          'Bạn chỉ có thể chặn tài khoản cùng lớp, bạn bè hoặc đã có tương tác.',
          403
        );
      }
      if (target.role === 'admin') {
        throw new ChatHttpError(
          'Không thể chặn tài khoản Admin hỗ trợ chính thức của WordNest.',
          400
        );
      }
      if (actor.role !== 'admin') {
        const actorConvIds = new Set(
          store.participants
            .filter((p) => p.userId === actor.id && !p.leftAt)
            .map((p) => p.conversationId)
        );
        const sharedConv = store.participants.some(
          (p) => p.userId === cleanTarget && actorConvIds.has(p.conversationId)
        );
        const { pairKey } = buildFriendPairKey(actor.id, cleanTarget);
        const isFriend = areFriendsLocal(store, actor.id, cleanTarget);
        const hasPendingReq = store.friendRequests.some(
          (r) => r.pairKey === pairKey && r.status === 'pending'
        );
        const hasIncomingReqFromTarget = store.friendRequests.some(
          (r) => r.requesterId === cleanTarget && r.addresseeId === actor.id
        );
        if (
          !sharedConv &&
          !isFriend &&
          !hasPendingReq &&
          !hasIncomingReqFromTarget &&
          !getSharedClassesLocal(classes, actor.id, cleanTarget).allowed
        ) {
          throw new ChatHttpError(
            'Bạn chỉ có thể chặn tài khoản cùng lớp, bạn bè hoặc đã có tương tác.',
            403
          );
        }
      }
      const exists = store.blocks.some(
        (b) => b.blockerId === actor.id && b.blockedId === cleanTarget
      );
      if (!exists) {
        store.blocks.push({
          blockerId: actor.id,
          blockedId: cleanTarget,
          createdAt: new Date().toISOString(),
        });
      }
      clearFriendshipAndPendingLocal(store, actor.id, cleanTarget);
      await writeLocalChatStore(store);
    } else {
      const before = store.blocks.length;
      store.blocks = store.blocks.filter(
        (b) => !(b.blockerId === actor.id && b.blockedId === cleanTarget)
      );
      if (store.blocks.length !== before) {
        await writeLocalChatStore(store);
      }
    }
    return { ok: true };
  });
}

export async function chatCreateReport(
  actor: PublicAuthUser,
  params: {
    targetUserId: string;
    conversationId?: string | null;
    messageId?: string | null;
    reason: unknown;
    note?: unknown;
  }
): Promise<{ report: ChatReportDTO }> {
  const targetUserId = String(params.targetUserId || '').trim();
  if (!targetUserId || targetUserId === actor.id) {
    throw new ChatHttpError('Người bị báo cáo không hợp lệ.', 400);
  }
  if (!isValidChatReportReason(params.reason)) {
    throw new ChatHttpError('Lý do báo cáo không hợp lệ.', 400);
  }
  const reason: ChatReportReason = params.reason;
  const note = sanitizeReportNote(params.note);
  const conversationId =
    typeof params.conversationId === 'string' && params.conversationId.trim()
      ? params.conversationId.trim()
      : null;
  const messageId =
    typeof params.messageId === 'string' && params.messageId.trim()
      ? params.messageId.trim()
      : null;

  const reqBody = JSON.stringify({
    targetUserId,
    conversationId,
    messageId,
    reason,
    note,
  });
  if (isCloudGatewayMode()) {
    return callCloudGatewayChat('/reports', { method: 'POST', body: reqBody });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(actor.id, '/reports', { method: 'POST', body: reqBody });
  }

  return withLocalChatLock(async () => {
    const [store, classes, target] = await Promise.all([
      readLocalChatStore(),
      listTeacherClassesRawLocal(),
      dbFindUserById(targetUserId),
    ]);
    if (!target) {
      throw new ChatHttpError('Không tìm thấy tài khoản bị báo cáo.', 404);
    }
    if (target.role === 'admin') {
      throw new ChatHttpError('Không thể báo cáo tài khoản Quản trị viên WordNest.', 400);
    }

    let verifiedConvId = conversationId;
    const verifiedMsgId = messageId;

    if (!verifiedConvId && !verifiedMsgId) {
      throw new ChatHttpError('Cần gắn báo cáo với cuộc trò chuyện hoặc tin nhắn cụ thể.', 400);
    }
    if (verifiedConvId) {
      const conv = store.conversations.find((c) => c.id === verifiedConvId);
      if (!conv) {
        throw new ChatHttpError('Không tìm thấy cuộc trò chuyện.', 404);
      }
      if (!hasClassGroupReadAccessLocal(classes, conv, actor.id, actor.role, actor)) {
        throw new ChatHttpError('Bạn không còn là thành viên hoạt động của lớp học này.', 403);
      }
      const part = store.participants.find(
        (p) => p.conversationId === verifiedConvId && p.userId === actor.id && !p.leftAt
      );
      if (!part) {
        throw new ChatHttpError('Bạn không thuộc cuộc trò chuyện này.', 403);
      }
      const targetPart = store.participants.find(
        (p) => p.conversationId === verifiedConvId && p.userId === targetUserId
      );
      if (!targetPart) {
        throw new ChatHttpError('Người bị báo cáo không thuộc cuộc trò chuyện này.', 400);
      }
    }
    if (verifiedMsgId) {
      const msg = store.messages.find((m) => m.id === verifiedMsgId);
      if (!msg) {
        throw new ChatHttpError('Không tìm thấy tin nhắn cần báo cáo.', 404);
      }
      if (verifiedConvId && msg.conversationId !== verifiedConvId) {
        throw new ChatHttpError('Tin nhắn không thuộc cuộc trò chuyện đã chọn.', 400);
      }
      if (msg.senderId !== targetUserId) {
        throw new ChatHttpError(
          'Tin nhắn được chọn không phải do tài khoản bị báo cáo gửi.',
          400
        );
      }
      const conv = store.conversations.find((c) => c.id === msg.conversationId);
      if (conv && !hasClassGroupReadAccessLocal(classes, conv, actor.id, actor.role, actor)) {
        throw new ChatHttpError('Bạn không còn là thành viên hoạt động của lớp học này.', 403);
      }
      const part = store.participants.find(
        (p) => p.conversationId === msg.conversationId && p.userId === actor.id && !p.leftAt
      );
      if (!part) {
        throw new ChatHttpError('Bạn không có quyền báo cáo tin nhắn này.', 403);
      }
      verifiedConvId = msg.conversationId;
    }

    const now = new Date().toISOString();
    const record: LocalReportRecord = {
      id: `rpt_${crypto.randomBytes(8).toString('hex')}`,
      reporterId: actor.id,
      reportedUserId: targetUserId,
      conversationId: verifiedConvId,
      messageId: verifiedMsgId,
      reason,
      note,
      status: 'open',
      reviewedBy: null,
      reviewedAt: null,
      createdAt: now,
    };
    store.reports.push(record);
    await writeLocalChatStore(store);

    return { report: record };
  });
}

export async function chatListReportsAdmin(
  adminUser: PublicAuthUser
): Promise<{ reports: ChatReportDTO[] }> {
  if (!hasAdminScope(adminUser, ['support', 'class_ops', 'content_ops'])) {
    throw new ChatHttpError('Chỉ Quản trị viên có quyền kiểm duyệt mới được xem báo cáo chat.', 403);
  }
  if (isCloudGatewayMode()) {
    return callCloudGatewayChat('/reports', { method: 'GET' });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(adminUser.id, '/reports', { method: 'GET' });
  }

  const [store, usersById] = await Promise.all([readLocalChatStore(), buildUsersMapLocal()]);
  const reports: ChatReportDTO[] = [...store.reports]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100)
    .map((r) => ({
      ...r,
      reporterDisplayName: usersById.get(r.reporterId)?.displayName,
      reportedDisplayName: usersById.get(r.reportedUserId)?.displayName,
    }));
  return { reports };
}

export async function chatUpdateReportStatusAdmin(
  adminUser: PublicAuthUser,
  reportId: string,
  status: unknown
): Promise<{ report: ChatReportDTO }> {
  if (!hasAdminScope(adminUser, ['support', 'class_ops', 'content_ops'])) {
    throw new ChatHttpError('Chỉ Quản trị viên có quyền kiểm duyệt mới được xử lý báo cáo vi phạm.', 403);
  }
  const cleanId = String(reportId || '').trim();
  if (!cleanId) {
    throw new ChatHttpError('Thiếu mã báo cáo vi phạm.', 400);
  }
  if (!isValidChatReportStatus(status)) {
    throw new ChatHttpError('Trạng thái xử lý không hợp lệ.', 400);
  }
  const nextStatus: ChatReportStatus = status;
  const pathUrl = `/reports/${encodeURIComponent(cleanId)}`;
  const reqBody = JSON.stringify({ status: nextStatus });

  if (isCloudGatewayMode()) {
    return callCloudGatewayChat(pathUrl, { method: 'PATCH', body: reqBody });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(adminUser.id, pathUrl, { method: 'PATCH', body: reqBody });
  }

  return withLocalChatLock(async () => {
    const [store, usersById] = await Promise.all([readLocalChatStore(), buildUsersMapLocal()]);
    const rec = store.reports.find((r) => r.id === cleanId);
    if (!rec) {
      throw new ChatHttpError('Không tìm thấy báo cáo vi phạm.', 404);
    }
    rec.status = nextStatus;
    rec.reviewedBy = nextStatus === 'open' ? null : adminUser.id;
    rec.reviewedAt = nextStatus === 'open' ? null : new Date().toISOString();
    await writeLocalChatStore(store);
    return {
      report: {
        ...rec,
        reporterDisplayName: usersById.get(rec.reporterId)?.displayName,
        reportedDisplayName: usersById.get(rec.reportedUserId)?.displayName,
      },
    };
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// FRIEND REQUESTS & DIRECT FRIENDSHIPS (SELF-STUDY LEARNERS)
// ═════════════════════════════════════════════════════════════════════════════

export async function chatListFriends(actor: PublicAuthUser): Promise<ChatFriendsOverview> {
  if (isCloudGatewayMode()) {
    const res = await callCloudGatewayChat<Partial<ChatFriendsOverview>>('/friends', { method: 'GET' });
    return {
      friends: Array.isArray(res.friends) ? res.friends : [],
      incomingRequests: Array.isArray(res.incomingRequests) ? res.incomingRequests : [],
      outgoingRequests: Array.isArray(res.outgoingRequests) ? res.outgoingRequests : [],
      recentRequests: Array.isArray(res.recentRequests) ? res.recentRequests : [],
      incomingCount: Number(res.incomingCount || 0),
    };
  }
  if (isD1ChatMode()) {
    const res = await callD1ServerChat<Partial<ChatFriendsOverview>>(actor.id, '/friends', {
      method: 'GET',
    });
    return {
      friends: Array.isArray(res.friends) ? res.friends : [],
      incomingRequests: Array.isArray(res.incomingRequests) ? res.incomingRequests : [],
      outgoingRequests: Array.isArray(res.outgoingRequests) ? res.outgoingRequests : [],
      recentRequests: Array.isArray(res.recentRequests) ? res.recentRequests : [],
      incomingCount: Number(res.incomingCount || 0),
    };
  }

  const [store, usersById] = await Promise.all([readLocalChatStore(), buildUsersMapLocal()]);

  const isAnyBlocked = (peerId: string): boolean => {
    const b = getBlockPairLocal(store, actor.id, peerId);
    return b.isBlockedByMe || b.isBlockingMe;
  };

  const friends: ChatFriendDTO[] = [];
  for (const f of [...store.friendships].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const peerId =
      f.userLowId === actor.id ? f.userHighId : f.userHighId === actor.id ? f.userLowId : null;
    if (!peerId || isAnyBlocked(peerId)) continue;
    const peer = usersById.get(peerId);
    if (!peer || peer.disabled) continue;
    friends.push({
      userId: peer.id,
      username: peer.username,
      displayName: peer.displayName,
      role: peer.role,
      clubName: peer.clubName,
      since: f.createdAt,
    });
  }

  const incomingRequests: ChatFriendRequestDTO[] = [];
  const outgoingRequests: ChatFriendRequestDTO[] = [];
  const recentRequests: ChatFriendRequestDTO[] = [];
  const relatedReqs = store.friendRequests
    .filter((r) => r.requesterId === actor.id || r.addresseeId === actor.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  for (const r of relatedReqs) {
    const direction: 'incoming' | 'outgoing' =
      r.addresseeId === actor.id ? 'incoming' : 'outgoing';
    const peerId = direction === 'incoming' ? r.requesterId : r.addresseeId;
    if (isAnyBlocked(peerId)) continue;
    const peer = usersById.get(peerId);
    if (!peer || peer.disabled) continue;
    const dto: ChatFriendRequestDTO = {
      id: r.id,
      direction,
      status: r.status,
      note: r.note,
      peer: {
        id: peer.id,
        username: peer.username,
        displayName: peer.displayName,
        role: peer.role,
        clubName: peer.clubName,
      },
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
    if (r.status === 'pending') {
      if (direction === 'incoming') incomingRequests.push(dto);
      else outgoingRequests.push(dto);
    } else if (recentRequests.length < CHAT_LIMITS.MAX_RECENT_FRIEND_REQUESTS) {
      recentRequests.push(dto);
    }
  }

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    recentRequests,
    incomingCount: incomingRequests.length,
  };
}

export async function chatLookupFriendByHandle(
  actor: PublicAuthUser,
  rawHandle: unknown
): Promise<ChatFriendLookupResult> {
  const parsed = normalizeFriendHandleQuery(rawHandle);
  if (!parsed.ok) {
    throw new ChatHttpError(parsed.error, 400);
  }
  const qs = `?handle=${encodeURIComponent(parsed.username)}`;
  if (isCloudGatewayMode()) {
    return callCloudGatewayChat<ChatFriendLookupResult>(`/friends/lookup${qs}`, { method: 'GET' });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat<ChatFriendLookupResult>(actor.id, `/friends/lookup${qs}`, {
      method: 'GET',
    });
  }

  const [store, usersById, classes] = await Promise.all([
    readLocalChatStore(),
    buildUsersMapLocal(),
    listTeacherClassesRawLocal(),
  ]);

  let target: PublicAuthUser | undefined;
  for (const u of usersById.values()) {
    if (u.username.toLowerCase() === parsed.username) {
      target = u;
      break;
    }
  }
  if (!target || target.disabled || target.id === actor.id) {
    return { found: false };
  }

  const blocks = getBlockPairLocal(store, actor.id, target.id);
  if (blocks.isBlockingMe) {
    // Hide block status from the blocked user
    return { found: false };
  }

  const { pairKey } = buildFriendPairKey(actor.id, target.id);
  const isFriend = areFriendsLocal(store, actor.id, target.id);
  const pending = store.friendRequests.find(
    (r) => r.pairKey === pairKey && r.status === 'pending'
  );
  const sharedClass = getSharedClassesLocal(classes, actor.id, target.id);

  let relation: ChatFriendRelationshipState = 'none';
  if (blocks.isBlockedByMe) relation = 'blocked';
  else if (isFriend) relation = 'friends';
  else if (pending) {
    relation = pending.requesterId === actor.id ? 'outgoing_pending' : 'incoming_pending';
  }

  const canChatNow =
    !blocks.isBlockedByMe &&
    (actor.role === 'admin' || target.role === 'admin' || isFriend || sharedClass.allowed);

  return {
    found: true,
    user: {
      id: target.id,
      username: target.username,
      displayName: target.displayName,
      role: target.role,
      clubName: target.clubName,
      relation,
      pendingRequestId: pending?.id || null,
      canChatNow,
    },
  };
}

export async function chatSendFriendRequest(
  actor: PublicAuthUser,
  params: { handle?: unknown; targetUserId?: unknown; note?: unknown }
): Promise<{
  request?: ChatFriendRequestDTO;
  friend?: ChatFriendDTO;
  deduplicated?: boolean;
  autoAccepted?: boolean;
  alreadyFriends?: boolean;
}> {
  const note = sanitizeFriendRequestNote(params.note);
  const handleStr = typeof params.handle === 'string' && params.handle.trim() ? params.handle.trim() : '';
  const targetUserIdStr =
    typeof params.targetUserId === 'string' && params.targetUserId.trim()
      ? params.targetUserId.trim()
      : '';

  if (handleStr) {
    const h = normalizeFriendHandleQuery(handleStr);
    if (!h.ok) throw new ChatHttpError(h.error, 400);
  } else if (!targetUserIdStr) {
    throw new ChatHttpError('Vui lòng nhập tên người dùng WordNest muốn kết bạn.', 400);
  }

  const reqBody = JSON.stringify({
    ...(handleStr ? { handle: handleStr } : {}),
    ...(targetUserIdStr ? { targetUserId: targetUserIdStr } : {}),
    ...(note ? { note } : {}),
  });

  if (isCloudGatewayMode()) {
    return callCloudGatewayChat('/friends/requests', { method: 'POST', body: reqBody });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(actor.id, '/friends/requests', { method: 'POST', body: reqBody });
  }

  return withLocalChatLock(async () => {
    const [store, usersById] = await Promise.all([readLocalChatStore(), buildUsersMapLocal()]);

    let target: PublicAuthUser | undefined;
    if (handleStr) {
      const h = normalizeFriendHandleQuery(handleStr);
      if (!h.ok) throw new ChatHttpError(h.error, 400);
      for (const u of usersById.values()) {
        if (u.username.toLowerCase() === h.username) {
          target = u;
          break;
        }
      }
    } else {
      target = usersById.get(targetUserIdStr);
    }

    // Return uniform 403 for nonexistent/disabled targets and targets blocking the actor
    // so blocked callers cannot distinguish block state from non-existent accounts.
    if (!target || target.disabled) {
      throw new ChatHttpError('Không thể gửi lời mời kết bạn cho tài khoản này lúc này.', 403);
    }
    if (target.id === actor.id) {
      throw new ChatHttpError('Bạn không thể tự gửi lời mời kết bạn cho chính mình.', 400);
    }
    if (target.role === 'admin') {
      throw new ChatHttpError(
        'Bạn có thể nhắn trực tiếp Hỗ trợ Admin mà không cần gửi lời mời kết bạn.',
        400
      );
    }

    const blocks = getBlockPairLocal(store, actor.id, target.id);
    if (blocks.isBlockedByMe) {
      throw new ChatHttpError(
        'Bạn đang chặn tài khoản này. Hãy bỏ chặn trước khi gửi lời mời kết bạn.',
        403
      );
    }
    if (blocks.isBlockingMe) {
      throw new ChatHttpError('Không thể gửi lời mời kết bạn cho tài khoản này lúc này.', 403);
    }

    const { pairKey, lowId, highId } = buildFriendPairKey(actor.id, target.id);
    if (areFriendsLocal(store, actor.id, target.id)) {
      return { alreadyFriends: true };
    }

    const now = new Date().toISOString();
    const existingPending = store.friendRequests.find(
      (r) => r.pairKey === pairKey && r.status === 'pending'
    );
    if (existingPending) {
      if (existingPending.requesterId === actor.id) {
        return {
          deduplicated: true,
          request: {
            id: existingPending.id,
            direction: 'outgoing',
            status: 'pending',
            note: existingPending.note,
            peer: {
              id: target.id,
              username: target.username,
              displayName: target.displayName,
              role: target.role,
              clubName: target.clubName,
            },
            createdAt: existingPending.createdAt,
            updatedAt: existingPending.updatedAt,
          },
        };
      }
      // Mutual pending request -> auto-accept
      existingPending.status = 'accepted';
      existingPending.respondedAt = now;
      existingPending.updatedAt = now;
      if (!areFriendsLocal(store, actor.id, target.id)) {
        store.friendships.push({
          pairKey,
          userLowId: lowId,
          userHighId: highId,
          createdBy: actor.id,
          createdAt: now,
        });
      }
      await writeLocalChatStore(store);
      return {
        autoAccepted: true,
        friend: {
          userId: target.id,
          username: target.username,
          displayName: target.displayName,
          role: target.role,
          clubName: target.clubName,
          since: now,
        },
      };
    }

    // Anti-harassment cooldown: throttle repeated invites to the same user after 3+ declines in 24h
    const declineCutoffIso = new Date(
      Date.now() - CHAT_LIMITS.DECLINED_COOLDOWN_WINDOW_MS
    ).toISOString();
    const recentDeclines = store.friendRequests.filter(
      (r) =>
        r.requesterId === actor.id &&
        r.addresseeId === target.id &&
        r.status === 'declined' &&
        (r.respondedAt || r.updatedAt) >= declineCutoffIso
    ).length;
    if (recentDeclines >= CHAT_LIMITS.MAX_DECLINED_REQUESTS_PER_PAIR_24H) {
      throw new ChatHttpError(
        'Người này đã từ chối lời mời kết bạn nhiều lần gần đây. Vui lòng thử lại sau 24 giờ.',
        429,
        24 * 60 * 60
      );
    }

    const outgoingCount = store.friendRequests.filter(
      (r) => r.requesterId === actor.id && r.status === 'pending'
    ).length;
    if (outgoingCount >= CHAT_LIMITS.MAX_PENDING_OUTGOING_REQUESTS) {
      throw new ChatHttpError(
        `Bạn đang có quá nhiều lời mời kết bạn chờ duyệt (tối đa ${CHAT_LIMITS.MAX_PENDING_OUTGOING_REQUESTS}). Hãy hủy bớt lời mời cũ trước khi gửi thêm.`,
        429
      );
    }

    const reqId = `freq_${crypto.randomBytes(8).toString('hex')}`;
    const record: LocalFriendRequestRecord = {
      id: reqId,
      pairKey,
      requesterId: actor.id,
      addresseeId: target.id,
      status: 'pending',
      note,
      createdAt: now,
      respondedAt: null,
      updatedAt: now,
    };
    store.friendRequests.push(record);
    await writeLocalChatStore(store);

    return {
      request: {
        id: reqId,
        direction: 'outgoing',
        status: 'pending',
        note,
        peer: {
          id: target.id,
          username: target.username,
          displayName: target.displayName,
          role: target.role,
          clubName: target.clubName,
        },
        createdAt: now,
        updatedAt: now,
      },
    };
  });
}

export async function chatActOnFriendRequest(
  actor: PublicAuthUser,
  requestId: string,
  actionRaw: unknown
): Promise<{ status: ChatFriendRequestStatus; friend?: ChatFriendDTO }> {
  const cleanId = String(requestId || '').trim();
  if (!cleanId) {
    throw new ChatHttpError('Thiếu mã lời mời kết bạn.', 400);
  }
  if (!isValidFriendRequestAction(actionRaw)) {
    throw new ChatHttpError('Hành động xử lý lời mời kết bạn không hợp lệ.', 400);
  }
  const action: ChatFriendRequestAction = actionRaw;
  const pathUrl = `/friends/requests/${encodeURIComponent(cleanId)}`;
  const reqBody = JSON.stringify({ action });

  if (isCloudGatewayMode()) {
    return callCloudGatewayChat(pathUrl, { method: 'PATCH', body: reqBody });
  }
  if (isD1ChatMode()) {
    return callD1ServerChat(actor.id, pathUrl, { method: 'PATCH', body: reqBody });
  }

  return withLocalChatLock(async () => {
    const [store, usersById] = await Promise.all([readLocalChatStore(), buildUsersMapLocal()]);
    const rec = store.friendRequests.find((r) => r.id === cleanId);
    if (!rec) {
      throw new ChatHttpError('Không tìm thấy lời mời kết bạn.', 404);
    }
    const isRequester = rec.requesterId === actor.id;
    const isAddressee = rec.addresseeId === actor.id;
    if (!isRequester && !isAddressee) {
      throw new ChatHttpError('Bạn không có quyền thao tác với lời mời này.', 403);
    }
    if (action === 'cancel' && !isRequester) {
      throw new ChatHttpError('Chỉ người gửi mới có thể hủy lời mời kết bạn.', 403);
    }
    if ((action === 'accept' || action === 'decline') && !isAddressee) {
      throw new ChatHttpError(
        'Chỉ người nhận mới có thể chấp nhận hoặc từ chối lời mời kết bạn.',
        403
      );
    }
    if (rec.status !== 'pending') {
      throw new ChatHttpError('Lời mời kết bạn này đã được xử lý trước đó.', 409);
    }

    const peerId = isRequester ? rec.addresseeId : rec.requesterId;
    const now = new Date().toISOString();

    if (action === 'accept') {
      const peer = usersById.get(peerId);
      if (!peer || peer.disabled) {
        throw new ChatHttpError('Tài khoản người gửi hiện không còn hoạt động.', 404);
      }
      const blocks = getBlockPairLocal(store, actor.id, peerId);
      if (blocks.isBlockedByMe || blocks.isBlockingMe) {
        throw new ChatHttpError(
          'Không thể chấp nhận lời mời kết bạn do trạng thái chặn hiện tại.',
          403
        );
      }
      rec.status = 'accepted';
      rec.respondedAt = now;
      rec.updatedAt = now;
      const { pairKey, lowId, highId } = buildFriendPairKey(actor.id, peerId);
      if (!areFriendsLocal(store, actor.id, peerId)) {
        store.friendships.push({
          pairKey,
          userLowId: lowId,
          userHighId: highId,
          createdBy: actor.id,
          createdAt: now,
        });
      }
      await writeLocalChatStore(store);
      return {
        status: 'accepted',
        friend: {
          userId: peer.id,
          username: peer.username,
          displayName: peer.displayName,
          role: peer.role,
          clubName: peer.clubName,
          since: now,
        },
      };
    }

    const nextStatus: ChatFriendRequestStatus = action === 'decline' ? 'declined' : 'cancelled';
    rec.status = nextStatus;
    rec.respondedAt = now;
    rec.updatedAt = now;
    await writeLocalChatStore(store);
    return { status: nextStatus };
  });
}

export async function chatRemoveFriend(
  actor: PublicAuthUser,
  targetUserId: string
): Promise<{ ok: true }> {
  const cleanTarget = String(targetUserId || '').trim();
  if (!cleanTarget || cleanTarget === actor.id) {
    throw new ChatHttpError('Tài khoản cần gỡ kết bạn không hợp lệ.', 400);
  }
  const reqBody = JSON.stringify({ targetUserId: cleanTarget });
  if (isCloudGatewayMode()) {
    await callCloudGatewayChat('/friends', { method: 'DELETE', body: reqBody });
    return { ok: true };
  }
  if (isD1ChatMode()) {
    await callD1ServerChat(actor.id, '/friends', { method: 'DELETE', body: reqBody });
    return { ok: true };
  }

  return withLocalChatLock(async () => {
    const store = await readLocalChatStore();
    const { pairKey } = buildFriendPairKey(actor.id, cleanTarget);
    const before = store.friendships.length;
    store.friendships = store.friendships.filter((f) => f.pairKey !== pairKey);
    if (store.friendships.length !== before) {
      await writeLocalChatStore(store);
    }
    return { ok: true };
  });
}
