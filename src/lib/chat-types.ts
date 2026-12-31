/**
 * WordNest In-App Chat Shared Core (100% Runtime-Agnostic)
 *
 * Shared directly between:
 *  - Next.js Server (`src/lib/chat-db.server.ts`, `src/app/api/chat/*`)
 *  - Next.js Client UI (`src/components/ChatView.tsx`, `src/components/chat/*`)
 *  - Cloudflare D1 Worker (`cloudflare/d1-worker/src/chat-routes.ts`)
 */

import type { SharedUserRole } from './shared-auth-core.ts';

export type ChatConversationKind = 'direct' | 'support' | 'class_group';
export type ChatParticipantRole = 'member' | 'teacher' | 'admin';
export type ChatContentRefType = 'word' | 'exam' | 'exam_question' | 'image' | 'reply';
export type ChatReportReason = 'spam' | 'harassment' | 'inappropriate' | 'scam' | 'other';
export type ChatReportStatus = 'open' | 'reviewed' | 'dismissed';
export type ChatFriendRequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';
export type ChatFriendRequestAction = 'accept' | 'decline' | 'cancel';
export type ChatFriendRelationshipState =
  | 'none'
  | 'friends'
  | 'outgoing_pending'
  | 'incoming_pending'
  | 'blocked';

export const ALLOWED_CHAT_REPORT_STATUSES: readonly ChatReportStatus[] = [
  'open',
  'reviewed',
  'dismissed',
] as const;

export const CHAT_LIMITS = {
  MAX_MESSAGE_LENGTH: 2000,
  MAX_REPORT_NOTE_LENGTH: 500,
  MAX_FRIEND_NOTE_LENGTH: 200,
  MAX_CLIENT_MSG_ID_LENGTH: 64,
  DEFAULT_MESSAGES_PAGE: 40,
  MAX_MESSAGES_PAGE: 100,
  MAX_CONVERSATIONS_LIST: 80,
  MAX_PENDING_OUTGOING_REQUESTS: 30,
  MAX_RECENT_FRIEND_REQUESTS: 20,
  MAX_DECLINED_REQUESTS_PER_PAIR_24H: 3,
  DECLINED_COOLDOWN_WINDOW_MS: 24 * 60 * 60 * 1000,
  MAX_CONTENT_REF_TITLE_LENGTH: 120,
  MAX_CONTENT_REF_SUBTITLE_LENGTH: 160,
  MAX_IMAGE_DATA_URL_LENGTH: 900_000,
  MAX_REPLY_PREVIEW_LENGTH: 140,
  ADMIN_AUTO_REPLY_COOLDOWN_MS: 6 * 60 * 60 * 1000,
} as const;

export const DEFAULT_ADMIN_AUTO_REPLY_BODY =
  'Chào bạn! 👋 Đội ngũ Hỗ trợ WordNest đã nhận được tin nhắn của bạn và sẽ phản hồi trong ít phút tới. Nếu cần hỏi bài TOEIC hoặc từ vựng, bạn có thể bấm nút Đính kèm (📎) hoặc gửi ảnh chụp màn hình ngay tại đây nhé!';

export const CHAT_FRIEND_REQUEST_STATUS_LABELS: Record<ChatFriendRequestStatus, string> = {
  pending: 'Đang chờ',
  accepted: 'Đã chấp nhận',
  declined: 'Đã từ chối',
  cancelled: 'Đã hủy',
};

export const ALLOWED_CHAT_REPORT_REASONS: readonly ChatReportReason[] = [
  'spam',
  'harassment',
  'inappropriate',
  'scam',
  'other',
] as const;

export const CHAT_REPORT_REASON_LABELS: Record<ChatReportReason, string> = {
  spam: 'Tin nhắn rác / Quảng cáo',
  harassment: 'Quấy rối / Lời lẽ xúc phạm',
  inappropriate: 'Nội dung không phù hợp học tập',
  scam: 'Lừa đảo / Giả mạo',
  other: 'Lý do khác',
};

export interface ChatReplyQuote {
  messageId: string;
  senderName: string;
  preview: string;
}

export interface ChatContentRef {
  type: ChatContentRefType;
  id: string;
  title: string;
  subtitle?: string;
  examId?: string;
  questionNumber?: number;
  word?: string;
  imageDataUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  replyTo?: ChatReplyQuote;
}

export interface ChatPeerSummary {
  id: string;
  username: string;
  displayName: string;
  role: SharedUserRole;
  clubName: string | null;
  relationLabel: string;
  classNames?: string[];
  isBlockedByMe?: boolean;
  isBlockingMe?: boolean;
}

export interface ChatClassRoomSummary {
  classId: string;
  className: string;
  clubName: string;
  ownerName: string;
  memberCount: number;
  conversationId: string | null;
}

export const PENDING_CHAT_REF_STORAGE_KEY = 'wn_chat_pending_ref_v1';
export const PENDING_CHAT_CLASS_ID_STORAGE_KEY = 'wn_chat_open_class_id_v1';

export interface ChatLastMessagePreview {
  id: string;
  senderId: string;
  senderDisplayName: string;
  body: string;
  createdAt: string;
}

export interface ChatConversationDTO {
  id: string;
  kind: ChatConversationKind;
  title: string;
  classId: string | null;
  peer: ChatPeerSummary | null;
  lastMessage: ChatLastMessagePreview | null;
  unreadCount: number;
  lastReadAt: string | null;
  peerLastReadAt: string | null;
  isBlockedByMe: boolean;
  isBlockingMe: boolean;
  canSend: boolean;
  cannotSendReason?: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface ChatMessageDTO {
  id: string;
  conversationId: string;
  senderId: string;
  senderDisplayName: string;
  senderRole: SharedUserRole;
  body: string;
  clientMessageId: string | null;
  contentRef: ChatContentRef | null;
  createdAt: string;
}

export interface ChatReportDTO {
  id: string;
  reporterId: string;
  reporterDisplayName?: string;
  reportedUserId: string;
  reportedDisplayName?: string;
  conversationId: string | null;
  messageId: string | null;
  reason: ChatReportReason;
  note: string;
  status: ChatReportStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface ChatBlockEntry {
  blockedUserId: string;
  username: string;
  displayName: string;
  role: SharedUserRole;
  createdAt: string;
}

export interface ChatFriendDTO {
  userId: string;
  username: string;
  displayName: string;
  role: SharedUserRole;
  clubName: string | null;
  since: string;
}

export interface ChatFriendRequestDTO {
  id: string;
  direction: 'incoming' | 'outgoing';
  status: ChatFriendRequestStatus;
  note: string;
  peer: {
    id: string;
    username: string;
    displayName: string;
    role: SharedUserRole;
    clubName: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ChatFriendsOverview {
  friends: ChatFriendDTO[];
  incomingRequests: ChatFriendRequestDTO[];
  outgoingRequests: ChatFriendRequestDTO[];
  recentRequests: ChatFriendRequestDTO[];
  incomingCount: number;
}

export interface ChatFriendLookupResult {
  found: boolean;
  user?: {
    id: string;
    username: string;
    displayName: string;
    role: SharedUserRole;
    clubName: string | null;
    relation: ChatFriendRelationshipState;
    pendingRequestId?: string | null;
    canChatNow: boolean;
  };
}

const CLIENT_MSG_ID_RE = /^[A-Za-z0-9_.:-]{6,64}$/;
const SAFE_REF_ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;

/**
 * Deterministic canonical key for 1-1 conversations so concurrent opens
 * between the same two accounts always resolve to a single thread.
 */
export function buildDirectConversationKey(
  kind: 'direct' | 'support',
  userA: string,
  userB: string
): string {
  const [first, second] = userA < userB ? [userA, userB] : [userB, userA];
  return `${kind}:${first}:${second}`;
}

export function buildFriendPairKey(userA: string, userB: string): {
  pairKey: string;
  lowId: string;
  highId: string;
} {
  const [lowId, highId] = userA < userB ? [userA, userB] : [userB, userA];
  return { pairKey: `${lowId}:${highId}`, lowId, highId };
}

/**
 * Formats a user's WordNest share handle (`@username`) safely without exposing email/PII.
 */
export function formatWordNestHandle(username: string): string {
  const clean = String(username || '').trim().toLowerCase().replace(/^@+/, '');
  return clean ? `@${clean}` : '';
}

const WORDNEST_HANDLE_RE = /^[a-z0-9_.-]{3,32}$/;

/**
 * Parses an exact WordNest handle (`username`, `@username`, or `WN-username`).
 * Rejects email addresses and wildcards to prevent PII lookup or directory scraping.
 */
export function normalizeFriendHandleQuery(
  raw: unknown
): { ok: true; username: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Vui lòng nhập chính xác tên người dùng WordNest (VD: @minhanh).' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Vui lòng nhập tên người dùng WordNest để tìm.' };
  }
  if (trimmed.includes('@') && trimmed.indexOf('@') > 0) {
    return {
      ok: false,
      error: 'Vì quyền riêng tư, WordNest chỉ tìm theo tên người dùng (@username), không tìm theo email.',
    };
  }
  let clean = trimmed.toLowerCase();
  if (clean.startsWith('@')) clean = clean.slice(1);
  if (clean.includes('@')) {
    return {
      ok: false,
      error: 'Vì quyền riêng tư, WordNest chỉ tìm theo tên người dùng (@username), không tìm theo email.',
    };
  }
  if (clean.startsWith('wn-')) clean = clean.slice(3);
  if (!WORDNEST_HANDLE_RE.test(clean)) {
    return {
      ok: false,
      error: 'Tên người dùng chỉ gồm 3–32 ký tự chữ thường, số hoặc dấu . _ -.',
    };
  }
  return { ok: true, username: clean };
}

export function sanitizeFriendRequestNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, CHAT_LIMITS.MAX_FRIEND_NOTE_LENGTH);
}

export function isValidFriendRequestAction(raw: unknown): raw is ChatFriendRequestAction {
  return raw === 'accept' || raw === 'decline' || raw === 'cancel';
}

/**
 * Strips unsafe control characters (while preserving newlines and tabs) and validates length.
 */
export function sanitizeChatMessageBody(
  raw: unknown
): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Nội dung tin nhắn phải là chuỗi văn bản hợp lệ.' };
  }
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  if (!normalized) {
    return { ok: false, error: 'Vui lòng nhập nội dung tin nhắn trước khi gửi.' };
  }
  if (normalized.length > CHAT_LIMITS.MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      error: `Tin nhắn tối đa ${CHAT_LIMITS.MAX_MESSAGE_LENGTH} ký tự (hiện tại ${normalized.length} ký tự).`,
    };
  }
  return { ok: true, text: normalized };
}

export function sanitizeClientMessageId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > CHAT_LIMITS.MAX_CLIENT_MSG_ID_LENGTH) return null;
  if (!CLIENT_MSG_ID_RE.test(trimmed)) return null;
  return trimmed;
}

export function isValidChatReportReason(raw: unknown): raw is ChatReportReason {
  return (
    typeof raw === 'string' &&
    (ALLOWED_CHAT_REPORT_REASONS as readonly string[]).includes(raw)
  );
}

export function isValidChatReportStatus(raw: unknown): raw is ChatReportStatus {
  return (
    typeof raw === 'string' &&
    (ALLOWED_CHAT_REPORT_STATUSES as readonly string[]).includes(raw)
  );
}

export function sanitizeReportNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, CHAT_LIMITS.MAX_REPORT_NOTE_LENGTH);
}

const IMAGE_DATA_URL_RE =
  /^data:image\/(jpeg|png|webp|gif);base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;

function sanitizeChatReplyQuote(raw: unknown): ChatReplyQuote | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const messageId = typeof r.messageId === 'string' ? r.messageId.trim() : '';
  if (!messageId || !SAFE_REF_ID_RE.test(messageId)) return undefined;
  const senderName = (typeof r.senderName === 'string' ? r.senderName : '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 60);
  const preview = (typeof r.preview === 'string' ? r.preview : '')
    .replace(/\s+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, CHAT_LIMITS.MAX_REPLY_PREVIEW_LENGTH);
  if (!senderName || !preview) return undefined;
  return { messageId, senderName, preview };
}

function sanitizeImageDimension(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1) return undefined;
  return Math.min(4096, Math.floor(raw));
}

export function sanitizeChatContentRef(raw: unknown): ChatContentRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const type = rec.type;
  if (
    type !== 'word' &&
    type !== 'exam' &&
    type !== 'exam_question' &&
    type !== 'image' &&
    type !== 'reply'
  ) {
    return null;
  }

  const rawTitle = typeof rec.title === 'string' ? rec.title.trim() : '';
  const cleanTitle = rawTitle
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .slice(0, CHAT_LIMITS.MAX_CONTENT_REF_TITLE_LENGTH);

  const rawSubtitle = typeof rec.subtitle === 'string' ? rec.subtitle.trim() : '';
  const cleanSubtitle = rawSubtitle
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .slice(0, CHAT_LIMITS.MAX_CONTENT_REF_SUBTITLE_LENGTH);

  const replyTo = sanitizeChatReplyQuote(rec.replyTo);

  if (type === 'reply') {
    if (!replyTo) return null;
    const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
    const id = SAFE_REF_ID_RE.test(rawId) ? rawId : replyTo.messageId;
    return {
      type: 'reply',
      id,
      title: cleanTitle || 'Trả lời tin nhắn',
      ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
      replyTo,
    };
  }

  if (type === 'image') {
    const rawDataUrl = typeof rec.imageDataUrl === 'string' ? rec.imageDataUrl.trim() : '';
    if (
      !rawDataUrl ||
      rawDataUrl.length > CHAT_LIMITS.MAX_IMAGE_DATA_URL_LENGTH ||
      !IMAGE_DATA_URL_RE.test(rawDataUrl)
    ) {
      return null;
    }
    const imageWidth = sanitizeImageDimension(rec.imageWidth);
    const imageHeight = sanitizeImageDimension(rec.imageHeight);
    const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
    const id = SAFE_REF_ID_RE.test(rawId) ? rawId : 'image';
    return {
      type: 'image',
      id,
      title: cleanTitle || 'Hình ảnh',
      ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
      imageDataUrl: rawDataUrl,
      ...(imageWidth !== undefined ? { imageWidth } : {}),
      ...(imageHeight !== undefined ? { imageHeight } : {}),
      ...(replyTo ? { replyTo } : {}),
    };
  }

  if (!cleanTitle) return null;

  if (type === 'word') {
    const rawWord =
      typeof rec.word === 'string' && rec.word.trim()
        ? rec.word.trim()
        : typeof rec.id === 'string'
          ? rec.id.trim()
          : '';
    const cleanWord = rawWord.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 80);
    if (!cleanWord) return null;
    return {
      type: 'word',
      id: cleanWord.toLowerCase(),
      title: cleanTitle,
      ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
      word: cleanWord,
      ...(replyTo ? { replyTo } : {}),
    };
  }

  const rawExamId =
    typeof rec.examId === 'string' && rec.examId.trim()
      ? rec.examId.trim()
      : typeof rec.id === 'string'
        ? rec.id.trim()
        : '';
  if (!SAFE_REF_ID_RE.test(rawExamId)) return null;

  if (type === 'exam_question') {
    const qNum = Number(rec.questionNumber);
    if (!Number.isInteger(qNum) || qNum < 1 || qNum > 250) return null;
    return {
      type: 'exam_question',
      id: `${rawExamId}#q${qNum}`,
      title: cleanTitle,
      ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
      examId: rawExamId,
      questionNumber: qNum,
      ...(replyTo ? { replyTo } : {}),
    };
  }

  return {
    type: 'exam',
    id: rawExamId,
    title: cleanTitle,
    ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
    examId: rawExamId,
    ...(replyTo ? { replyTo } : {}),
  };
}

export function buildMessagePreview(body: string, contentRef: ChatContentRef | null): string {
  const oneLine = body.replace(/\s+/g, ' ').trim();
  if (contentRef?.type === 'image') {
    return oneLine && oneLine !== '[Hình ảnh]'
      ? `🖼️ ${oneLine}`.slice(0, 110)
      : '🖼️ Hình ảnh';
  }
  if (oneLine) {
    return oneLine.length > 110 ? `${oneLine.slice(0, 107)}...` : oneLine;
  }
  if (contentRef) {
    return `[${contentRef.title}]`.slice(0, 110);
  }
  return '';
}

export function formatRoleBadgeLabel(role: SharedUserRole): string {
  switch (role) {
    case 'admin':
      return 'Admin hỗ trợ';
    case 'teacher':
      return 'Giáo viên';
    case 'club_leader':
      return 'Chủ nhiệm CLB';
    default:
      return 'Học viên';
  }
}
