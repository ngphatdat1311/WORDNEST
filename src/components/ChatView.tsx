'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  BookOpen,
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  Flag,
  GraduationCap,
  Headphones,
  Loader2,
  MessageCircle,
  MessageSquarePlus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import type { PublicAuthUser } from '@/lib/auth-db.server';
import {
  CHAT_REPORT_REASON_LABELS,
  formatRoleBadgeLabel,
  formatWordNestHandle,
  PENDING_CHAT_CLASS_ID_STORAGE_KEY,
  type ChatBlockEntry,
  type ChatClassRoomSummary,
  type ChatContentRef,
  type ChatConversationDTO,
  type ChatFriendDTO,
  type ChatFriendRequestDTO,
  type ChatMessageDTO,
  type ChatPeerSummary,
  type ChatReportDTO,
  type ChatReportReason,
} from '@/lib/chat-types';
import { useWordNestStore } from '@/store/useWordNestStore';
import { ChatComposer } from './chat/ChatComposer';
import { BlockedUsersModal, ChatReportModal } from './chat/ChatSafetyModals';
import { FriendsModal } from './chat/FriendsModal';
import { NewConversationModal } from './chat/NewConversationModal';

interface PendingMessageItem {
  clientMessageId: string;
  conversationId: string;
  body: string;
  contentRef: ChatContentRef | null;
  createdAt: string;
  status: 'sending' | 'failed';
  errorText?: string;
}

interface ChatViewProps {
  currentUser: PublicAuthUser;
  isOnline?: boolean;
  embeddedInAdmin?: boolean;
  onOpenWordLookup?: (word: string) => void;
  onBackToStudy?: () => void;
  onUnreadChange?: (totalUnread: number) => void;
}

const CHAT_BROADCAST_CHANNEL = 'wordnest_chat_sync_v1';
const ACTIVE_THREAD_POLL_MS = 4000;
const CONVERSATIONS_POLL_MS = 15000;

function formatRelativeTimeVi(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 45_000) return 'Vừa xong';
  if (diffMs < 3600_000) return `${Math.max(1, Math.floor(diffMs / 60_000))} phút`;
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function formatMessageClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function makeClientMessageId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `cmsg_${Date.now().toString(36)}_${rand}`;
}

export function ChatView({
  currentUser,
  isOnline = true,
  embeddedInAdmin = false,
  onOpenWordLookup,
  onBackToStudy,
  onUnreadChange,
}: ChatViewProps) {
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const showToast = useWordNestStore((s) => s.showToast);

  const [conversations, setConversations] = useState<ChatConversationDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [pendingMsgs, setPendingMsgs] = useState<PendingMessageItem[]>([]);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Contacts & modals
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [contacts, setContacts] = useState<ChatPeerSummary[]>([]);
  const [classRooms, setClassRooms] = useState<ChatClassRoomSummary[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<ChatBlockEntry[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);
  const [blockedModalOpen, setBlockedModalOpen] = useState(false);
  const [blockBusyUserId, setBlockBusyUserId] = useState<string | null>(null);

  // Friends & friend requests modal
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [friendsList, setFriendsList] = useState<ChatFriendDTO[]>([]);
  const [incomingFriendReqs, setIncomingFriendReqs] = useState<ChatFriendRequestDTO[]>([]);
  const [outgoingFriendReqs, setOutgoingFriendReqs] = useState<ChatFriendRequestDTO[]>([]);
  const [recentFriendReqs, setRecentFriendReqs] = useState<ChatFriendRequestDTO[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [copiedMyHandle, setCopiedMyHandle] = useState(false);

  // Report modal
  const [reportTarget, setReportTarget] = useState<{
    targetUserId: string;
    targetName: string;
    conversationId: string;
    messageId?: string | null;
    messagePreview?: string | null;
  } | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Admin safety reports view
  const [showAdminReports, setShowAdminReports] = useState(false);
  const [adminReports, setAdminReports] = useState<ChatReportDTO[]>([]);
  const [loadingAdminReports, setLoadingAdminReports] = useState(false);
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastLoadedCursorRef = useRef<{ createdAt: string; id: string } | null>(null);
  const selectedIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const broadcastSync = useCallback((kind: string, conversationId?: string) => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel(CHAT_BROADCAST_CHANNEL);
      ch.postMessage({ kind, conversationId, userId: currentUser.id, ts: Date.now() });
      ch.close();
    } catch {
      // ignore unsupported BroadcastChannel contexts
    }
  }, [currentUser.id]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  const filteredConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.peer?.username || '').toLowerCase().includes(q) ||
        (c.lastMessage?.body || '').toLowerCase().includes(q)
    );
  }, [conversations, searchTerm]);

  const fetchConversations = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoadingList(true);
      }
      try {
        const res = await fetch('/api/chat/conversations', { cache: 'no-store' });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          conversations?: ChatConversationDTO[];
          totalUnread?: number;
          pendingFriendRequests?: number;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Không thể tải danh sách cuộc trò chuyện.');
        }
        const nextList = Array.isArray(data.conversations) ? data.conversations : [];
        setConversations(nextList);
        setListError(null);
        onUnreadChange?.(
          Number(data.totalUnread || 0) + Number(data.pendingFriendRequests || 0)
        );
      } catch (err) {
        if (!options?.silent) {
          setListError(
            err instanceof Error ? err.message : 'Không thể kết nối máy chủ tin nhắn.'
          );
        }
      } finally {
        if (!options?.silent) {
          setLoadingList(false);
        }
      }
    },
    [onUnreadChange]
  );

  const fetchContacts = useCallback(async () => {
    setLoadingContacts(true);
    try {
      const res = await fetch('/api/chat/contacts', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        contacts?: ChatPeerSummary[];
        blockedUsers?: ChatBlockEntry[];
        classRooms?: ChatClassRoomSummary[];
      };
      if (res.ok) {
        setContacts(Array.isArray(data.contacts) ? data.contacts : []);
        setBlockedUsers(Array.isArray(data.blockedUsers) ? data.blockedUsers : []);
        setClassRooms(Array.isArray(data.classRooms) ? data.classRooms : []);
      }
    } catch {
      // ignore transient contact errors
    } finally {
      setLoadingContacts(false);
    }
  }, []);

  const fetchFriendsOverview = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoadingFriends(true);
    }
    try {
      const res = await fetch('/api/chat/friends', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        friends?: ChatFriendDTO[];
        incomingRequests?: ChatFriendRequestDTO[];
        outgoingRequests?: ChatFriendRequestDTO[];
        recentRequests?: ChatFriendRequestDTO[];
      };
      if (res.ok) {
        setFriendsList(Array.isArray(data.friends) ? data.friends : []);
        setIncomingFriendReqs(
          Array.isArray(data.incomingRequests) ? data.incomingRequests : []
        );
        setOutgoingFriendReqs(
          Array.isArray(data.outgoingRequests) ? data.outgoingRequests : []
        );
        setRecentFriendReqs(
          Array.isArray(data.recentRequests) ? data.recentRequests : []
        );
      }
    } catch {
      // ignore transient errors
    } finally {
      if (!options?.silent) {
        setLoadingFriends(false);
      }
    }
  }, []);

  const markRead = useCallback(
    async (conversationId: string, latestMessageId?: string) => {
      try {
        const res = await fetch(
          `/api/chat/conversations/${encodeURIComponent(conversationId)}/read`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(latestMessageId ? { messageId: latestMessageId } : {}),
          }
        );
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { lastReadAt?: string };
        setConversations((prev) => {
          let nextTotal = 0;
          const updated = prev.map((c) => {
            if (c.id === conversationId) {
              return {
                ...c,
                unreadCount: 0,
                lastReadAt: data.lastReadAt || c.lastReadAt,
              };
            }
            nextTotal += c.unreadCount;
            return c;
          });
          onUnreadChange?.(nextTotal + incomingFriendReqs.length);
          return updated;
        });
        broadcastSync('read', conversationId);
      } catch {
        // non-fatal
      }
    },
    [broadcastSync, incomingFriendReqs.length, onUnreadChange]
  );

  const loadMessagesFull = useCallback(
    async (conversationId: string, options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoadingMessages(true);
        setThreadError(null);
      }
      try {
        const res = await fetch(
          `/api/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
          { cache: 'no-store' }
        );
        const data = (await res.json().catch(() => ({}))) as {
          messages?: ChatMessageDTO[];
          conversation?: ChatConversationDTO;
          hasMoreOlder?: boolean;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Không thể tải tin nhắn.');
        }
        if (selectedIdRef.current !== conversationId) return;
        const loaded = Array.isArray(data.messages) ? data.messages : [];
        setMessages(loaded);
        setHasMoreOlder(Boolean(data.hasMoreOlder));
        setThreadError(null);
        const last = loaded[loaded.length - 1];
        lastLoadedCursorRef.current = last ? { createdAt: last.createdAt, id: last.id } : null;

        if (data.conversation) {
          setConversations((prev) =>
            prev.map((c) => (c.id === data.conversation!.id ? data.conversation! : c))
          );
          if (data.conversation.unreadCount > 0 && last) {
            void markRead(conversationId, last.id);
          }
        }
      } catch (err) {
        if (!options?.silent) {
          setThreadError(err instanceof Error ? err.message : 'Lỗi tải tin nhắn.');
        }
      } finally {
        if (!options?.silent) {
          setLoadingMessages(false);
        }
      }
    },
    [markRead]
  );

  const pollActiveThread = useCallback(async () => {
    const convId = selectedIdRef.current;
    if (!convId || !isOnline || document.visibilityState === 'hidden') return;
    const cursor = lastLoadedCursorRef.current;
    const qs = cursor
      ? `?afterCreatedAt=${encodeURIComponent(cursor.createdAt)}&afterId=${encodeURIComponent(cursor.id)}`
      : '';
    try {
      const res = await fetch(
        `/api/chat/conversations/${encodeURIComponent(convId)}/messages${qs}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        messages?: ChatMessageDTO[];
        conversation?: ChatConversationDTO;
      };
      if (selectedIdRef.current !== convId) return;
      const incoming = Array.isArray(data.messages) ? data.messages : [];
      if (incoming.length > 0) {
        setMessages((prev) => {
          const byId = new Set(prev.map((m) => m.id));
          const merged = [...prev];
          for (const m of incoming) {
            if (!byId.has(m.id)) merged.push(m);
          }
          const last = merged[merged.length - 1];
          if (last) {
            lastLoadedCursorRef.current = { createdAt: last.createdAt, id: last.id };
          }
          return merged;
        });
        const newest = incoming[incoming.length - 1];
        if (newest && newest.senderId !== currentUser.id) {
          void markRead(convId, newest.id);
        }
      }
      if (data.conversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === data.conversation!.id ? data.conversation! : c))
        );
      }
    } catch {
      // silent retry on next tick
    }
  }, [currentUser.id, isOnline, markRead]);

  const loadOlderMessages = useCallback(async () => {
    if (!selectedId || loadingOlder || messages.length === 0) return;
    const oldest = messages[0];
    setLoadingOlder(true);
    try {
      const res = await fetch(
        `/api/chat/conversations/${encodeURIComponent(selectedId)}/messages?beforeCreatedAt=${encodeURIComponent(oldest.createdAt)}`,
        { cache: 'no-store' }
      );
      const data = (await res.json().catch(() => ({}))) as {
        messages?: ChatMessageDTO[];
        hasMoreOlder?: boolean;
      };
      if (res.ok && Array.isArray(data.messages)) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const older = data.messages!.filter((m) => !existingIds.has(m.id));
          return [...older, ...prev];
        });
        setHasMoreOlder(Boolean(data.hasMoreOlder));
      }
    } finally {
      setLoadingOlder(false);
    }
  }, [loadingOlder, messages, selectedId]);

  const handleSelectConversation = useCallback((conversationId: string | null) => {
    setSelectedId(conversationId);
    if (!conversationId) {
      setMessages([]);
      setHasMoreOlder(false);
      setThreadError(null);
      lastLoadedCursorRef.current = null;
    }
  }, []);

  // Initial fetch (async IIFE keeps setState strictly inside async continuation)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [convRes, contactRes, friendRes] = await Promise.all([
          fetch('/api/chat/conversations', { cache: 'no-store' }),
          fetch('/api/chat/contacts', { cache: 'no-store' }),
          fetch('/api/chat/friends', { cache: 'no-store' }),
        ]);
        if (!active) return;
        const convData = (await convRes.json().catch(() => ({}))) as {
          conversations?: ChatConversationDTO[];
          totalUnread?: number;
          pendingFriendRequests?: number;
          error?: string;
        };
        if (convRes.ok) {
          setConversations(Array.isArray(convData.conversations) ? convData.conversations : []);
          setListError(null);
          onUnreadChange?.(
            Number(convData.totalUnread || 0) + Number(convData.pendingFriendRequests || 0)
          );
        } else {
          setListError(convData.error || 'Không thể tải danh sách cuộc trò chuyện.');
        }

        if (contactRes.ok) {
          const contactData = (await contactRes.json().catch(() => ({}))) as {
            contacts?: ChatPeerSummary[];
            blockedUsers?: ChatBlockEntry[];
            classRooms?: ChatClassRoomSummary[];
          };
          setContacts(Array.isArray(contactData.contacts) ? contactData.contacts : []);
          setBlockedUsers(Array.isArray(contactData.blockedUsers) ? contactData.blockedUsers : []);
          setClassRooms(Array.isArray(contactData.classRooms) ? contactData.classRooms : []);
        }

        if (friendRes.ok) {
          const fData = (await friendRes.json().catch(() => ({}))) as {
            friends?: ChatFriendDTO[];
            incomingRequests?: ChatFriendRequestDTO[];
            outgoingRequests?: ChatFriendRequestDTO[];
            recentRequests?: ChatFriendRequestDTO[];
          };
          setFriendsList(Array.isArray(fData.friends) ? fData.friends : []);
          setIncomingFriendReqs(
            Array.isArray(fData.incomingRequests) ? fData.incomingRequests : []
          );
          setOutgoingFriendReqs(
            Array.isArray(fData.outgoingRequests) ? fData.outgoingRequests : []
          );
          setRecentFriendReqs(
            Array.isArray(fData.recentRequests) ? fData.recentRequests : []
          );
        }
      } catch (err) {
        if (active) {
          setListError(
            err instanceof Error ? err.message : 'Không thể kết nối máy chủ tin nhắn.'
          );
        }
      } finally {
        if (active) setLoadingList(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [onUnreadChange]);

  // Load selected thread when changed
  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    (async () => {
      setLoadingMessages(true);
      setThreadError(null);
      try {
        const res = await fetch(
          `/api/chat/conversations/${encodeURIComponent(selectedId)}/messages`,
          { cache: 'no-store' }
        );
        const data = (await res.json().catch(() => ({}))) as {
          messages?: ChatMessageDTO[];
          conversation?: ChatConversationDTO;
          hasMoreOlder?: boolean;
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || 'Không thể tải tin nhắn.');
        }
        const loaded = Array.isArray(data.messages) ? data.messages : [];
        setMessages(loaded);
        setHasMoreOlder(Boolean(data.hasMoreOlder));
        setThreadError(null);
        const last = loaded[loaded.length - 1];
        lastLoadedCursorRef.current = last ? { createdAt: last.createdAt, id: last.id } : null;
        if (data.conversation) {
          setConversations((prev) =>
            prev.map((c) => (c.id === data.conversation!.id ? data.conversation! : c))
          );
          if (data.conversation.unreadCount > 0 && last) {
            void markRead(selectedId, last.id);
          }
        }
      } catch (err) {
        if (active) {
          setThreadError(err instanceof Error ? err.message : 'Lỗi tải tin nhắn.');
        }
      } finally {
        if (active) setLoadingMessages(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedId, markRead]);

  // Auto-scroll to latest message when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, pendingMsgs.length, selectedId]);

  // Adaptive polling (active thread 4s, list 15s; paused when hidden or offline)
  useEffect(() => {
    if (!isOnline) return;
    const listTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchConversations({ silent: true });
        void fetchFriendsOverview({ silent: true });
      }
    }, CONVERSATIONS_POLL_MS);

    const threadTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && selectedIdRef.current) {
        void pollActiveThread();
      }
    }, ACTIVE_THREAD_POLL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchConversations({ silent: true });
        void fetchFriendsOverview({ silent: true });
        if (selectedIdRef.current) void pollActiveThread();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(listTimer);
      window.clearInterval(threadTimer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchConversations, fetchFriendsOverview, isOnline, pollActiveThread]);

  // Instant multi-tab sync within the same browser
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(CHAT_BROADCAST_CHANNEL);
      ch.onmessage = (event: MessageEvent<{ userId?: string; conversationId?: string }>) => {
        if (event.data?.userId !== currentUser.id) return;
        void fetchConversations({ silent: true });
        void fetchFriendsOverview();
        if (
          event.data.conversationId &&
          event.data.conversationId === selectedIdRef.current
        ) {
          void pollActiveThread();
        }
      };
    } catch {
      // ignore
    }
    return () => {
      try {
        ch?.close();
      } catch {
        // ignore
      }
    };
  }, [currentUser.id, fetchConversations, fetchFriendsOverview, pollActiveThread]);

  const openOrStartConversation = useCallback(
    async (payload: { targetUserId?: string; support?: boolean; kind?: 'class_group'; classId?: string }) => {
      const busyKey = payload.support
        ? '__support__'
        : payload.classId
          ? `class:${payload.classId}`
          : payload.targetUserId || '__busy__';
      setOpeningUserId(busyKey);
      try {
        const res = await fetch('/api/chat/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          conversation?: ChatConversationDTO;
          error?: string;
        };
        if (!res.ok || !data.conversation) {
          throw new Error(data.error || 'Không thể mở cuộc trò chuyện.');
        }
        const conv = data.conversation;
        setConversations((prev) => {
          const rest = prev.filter((c) => c.id !== conv.id);
          return [conv, ...rest];
        });
        setSelectedId(conv.id);
        setShowAdminReports(false);
        setNewChatOpen(false);
        broadcastSync('conversation', conv.id);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Không thể mở cuộc trò chuyện.',
          'error'
        );
      } finally {
        setOpeningUserId(null);
      }
    },
    [broadcastSync, showToast]
  );

  // Consume deep-link to open a class group room directly (e.g. from TeacherClubPortal or HomeView)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let pendingClassId: string | null = null;
    try {
      pendingClassId = window.sessionStorage.getItem(PENDING_CHAT_CLASS_ID_STORAGE_KEY);
      if (pendingClassId) {
        window.sessionStorage.removeItem(PENDING_CHAT_CLASS_ID_STORAGE_KEY);
      }
    } catch {
      return;
    }
    if (!pendingClassId) return;
    const targetClassId = pendingClassId;
    const timer = window.setTimeout(() => {
      void openOrStartConversation({ kind: 'class_group', classId: targetClassId });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [openOrStartConversation]);

  const dispatchSendMessage = useCallback(
    async (item: PendingMessageItem) => {
      if (!isOnline) {
        setPendingMsgs((prev) =>
          prev.map((p) =>
            p.clientMessageId === item.clientMessageId
              ? { ...p, status: 'failed', errorText: 'Đang mất kết nối mạng. Bấm Thử lại khi có mạng.' }
              : p
          )
        );
        return;
      }

      setPendingMsgs((prev) => {
        const exists = prev.some((p) => p.clientMessageId === item.clientMessageId);
        if (exists) {
          return prev.map((p) =>
            p.clientMessageId === item.clientMessageId
              ? { ...p, status: 'sending', errorText: undefined }
              : p
          );
        }
        return [...prev, item];
      });

      try {
        const res = await fetch(
          `/api/chat/conversations/${encodeURIComponent(item.conversationId)}/messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              body: item.body,
              clientMessageId: item.clientMessageId,
              ...(item.contentRef ? { contentRef: item.contentRef } : {}),
            }),
          }
        );
        const data = (await res.json().catch(() => ({}))) as {
          message?: ChatMessageDTO;
          error?: string;
        };
        if (!res.ok || !data.message) {
          if (res.status === 403) {
            // Peer may have unfriended, blocked, or left class — refresh thread status immediately
            void Promise.all([
              fetchConversations({ silent: true }),
              fetchFriendsOverview(),
              loadMessagesFull(item.conversationId, { silent: true }),
            ]);
          }
          throw new Error(data.error || 'Không thể gửi tin nhắn.');
        }
        const saved = data.message;
        setPendingMsgs((prev) =>
          prev.filter((p) => p.clientMessageId !== item.clientMessageId)
        );
        setMessages((prev) => {
          if (prev.some((m) => m.id === saved.id)) return prev;
          const next = [...prev, saved];
          lastLoadedCursorRef.current = { createdAt: saved.createdAt, id: saved.id };
          return next;
        });
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.id === item.conversationId
              ? {
                  ...c,
                  lastMessage: {
                    id: saved.id,
                    senderId: saved.senderId,
                    senderDisplayName: saved.senderDisplayName,
                    body: saved.body,
                    createdAt: saved.createdAt,
                  },
                  lastReadAt: saved.createdAt,
                  updatedAt: saved.createdAt,
                }
              : c
          );
          updated.sort((a, b) =>
            (b.lastMessage?.createdAt || b.updatedAt).localeCompare(
              a.lastMessage?.createdAt || a.updatedAt
            )
          );
          return updated;
        });
        broadcastSync('message', item.conversationId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gửi tin thất bại.';
        setPendingMsgs((prev) =>
          prev.map((p) =>
            p.clientMessageId === item.clientMessageId
              ? { ...p, status: 'failed', errorText: msg }
              : p
          )
        );
      }
    },
    [broadcastSync, fetchConversations, fetchFriendsOverview, isOnline, loadMessagesFull]
  );

  const handleSendNew = useCallback(
    async (body: string, contentRef: ChatContentRef | null) => {
      if (!selectedId) return;
      await dispatchSendMessage({
        clientMessageId: makeClientMessageId(),
        conversationId: selectedId,
        body,
        contentRef,
        createdAt: new Date().toISOString(),
        status: 'sending',
      });
    },
    [dispatchSendMessage, selectedId]
  );

  const handleToggleBlock = useCallback(
    async (targetUserId: string, block: boolean) => {
      setBlockBusyUserId(targetUserId);
      try {
        const res = await fetch('/api/chat/blocks', {
          method: block ? 'POST' : 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetUserId }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Không thể cập nhật trạng thái chặn.');
        }
        showToast(
          block ? 'Đã chặn người dùng này.' : 'Đã bỏ chặn người dùng.',
          'success'
        );
        await Promise.all([
          fetchConversations({ silent: true }),
          fetchContacts(),
          fetchFriendsOverview(),
          selectedId ? loadMessagesFull(selectedId, { silent: true }) : Promise.resolve(),
        ]);
        broadcastSync('block', selectedId || undefined);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Thao tác thất bại.', 'error');
      } finally {
        setBlockBusyUserId(null);
      }
    },
    [
      broadcastSync,
      fetchContacts,
      fetchConversations,
      fetchFriendsOverview,
      loadMessagesFull,
      selectedId,
      showToast,
    ]
  );

  const handleSubmitReport = useCallback(
    async (reason: ChatReportReason, note: string) => {
      if (!reportTarget) return;
      setSubmittingReport(true);
      try {
        const res = await fetch('/api/chat/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetUserId: reportTarget.targetUserId,
            conversationId: reportTarget.conversationId,
            messageId: reportTarget.messageId || null,
            reason,
            note,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Không thể gửi báo cáo.');
        }
        setReportTarget(null);
        showToast('Đã ghi nhận báo cáo để Admin WordNest xem xét.', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gửi báo cáo thất bại.', 'error');
      } finally {
        setSubmittingReport(false);
      }
    },
    [reportTarget, showToast]
  );

  const loadAdminReports = useCallback(async () => {
    if (currentUser.role !== 'admin') return;
    setLoadingAdminReports(true);
    try {
      const res = await fetch('/api/admin/chat/reports', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as { reports?: ChatReportDTO[] };
      if (res.ok && Array.isArray(data.reports)) {
        setAdminReports(data.reports);
      }
    } finally {
      setLoadingAdminReports(false);
    }
  }, [currentUser.role]);

  const handleUpdateReportStatus = useCallback(
    async (reportId: string, status: 'reviewed' | 'dismissed' | 'open') => {
      setUpdatingReportId(reportId);
      try {
        const res = await fetch(`/api/admin/chat/reports/${encodeURIComponent(reportId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          report?: ChatReportDTO;
          error?: string;
        };
        if (!res.ok || !data.report) {
          throw new Error(data.error || 'Không thể cập nhật trạng thái báo cáo.');
        }
        setAdminReports((prev) =>
          prev.map((r) => (r.id === reportId ? data.report! : r))
        );
        showToast('Đã cập nhật trạng thái báo cáo.', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Cập nhật thất bại.', 'error');
      } finally {
        setUpdatingReportId(null);
      }
    },
    [showToast]
  );

  const handleOpenContentRef = useCallback(
    (ref: ChatContentRef) => {
      if (ref.type === 'word' && ref.word) {
        if (onOpenWordLookup) {
          onOpenWordLookup(ref.word);
        } else {
          showToast(`Từ vựng: ${ref.word}`, 'default');
        }
        return;
      }
      if ((ref.type === 'exam' || ref.type === 'exam_question') && ref.examId) {
        if (embeddedInAdmin) {
          showToast(
            `Nội dung gắn kèm: ${ref.title} (chuyển sang giao diện Học viên để mở đề).`,
            'default'
          );
          return;
        }
        try {
          window.sessionStorage.setItem('wn_exam_resume_id', ref.examId);
          if (ref.questionNumber) {
            window.sessionStorage.setItem('wn_exam_jump_q', String(ref.questionNumber));
          }
        } catch {
          // ignore storage limits
        }
        setActiveTab('exam');
        showToast(`Đang mở ${ref.title}...`, 'success');
      }
    },
    [embeddedInAdmin, onOpenWordLookup, setActiveTab, showToast]
  );

  const visiblePendingForThread = useMemo(
    () => pendingMsgs.filter((p) => p.conversationId === selectedId),
    [pendingMsgs, selectedId]
  );

  const latestOwnMessageId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].senderId === currentUser.id) return messages[i].id;
    }
    return null;
  }, [currentUser.id, messages]);

  const composerDisabledReason = useMemo(() => {
    if (!activeConversation) return null;
    if (!isOnline) {
      return 'Bạn đang ngoại tuyến. Tin nhắn mới cần kết nối mạng để đồng bộ.';
    }
    if (activeConversation.isBlockedByMe) {
      return 'Bạn đang chặn tài khoản này. Bấm "Bỏ chặn" ở góc trên để nhắn lại.';
    }
    if (activeConversation.isBlockingMe) {
      return 'Hiện không thể gửi tin nhắn vào cuộc trò chuyện này.';
    }
    if (!activeConversation.canSend) {
      return (
        activeConversation.cannotSendReason ||
        'Không thể gửi tin nhắn mới trong cuộc trò chuyện này.'
      );
    }
    return null;
  }, [activeConversation, isOnline]);

  const myHandle = formatWordNestHandle(currentUser.username);

  const handleCopyMyHandle = useCallback(async () => {
    if (!myHandle) return;
    try {
      await navigator.clipboard.writeText(myHandle);
      setCopiedMyHandle(true);
      showToast(`Đã sao chép mã WordNest: ${myHandle}`, 'success');
      window.setTimeout(() => setCopiedMyHandle(false), 1800);
    } catch {
      showToast(`Mã WordNest của bạn: ${myHandle}`, 'default');
    }
  }, [myHandle, showToast]);

  return (
    <section
      className="space-y-4"
      data-testid="chat-view"
      aria-label="Tin nhắn WordNest"
    >
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {!embeddedInAdmin && onBackToStudy && (
              <button
                type="button"
                onClick={onBackToStudy}
                className="px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại học
              </button>
            )}
            <h1 className="font-serif-display text-xl sm:text-2xl font-bold truncate">
              Tin nhắn
            </h1>
            {myHandle && (
              <button
                type="button"
                data-testid="chat-copy-my-handle-btn"
                onClick={() => void handleCopyMyHandle()}
                title="Sao chép mã WordNest để chia sẻ cho bạn học kết bạn"
                className="px-2.5 py-1 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 max-w-full"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <span className="truncate font-mono" style={{ color: 'var(--accent-text)' }}>
                  {myHandle}
                </span>
                {copiedMyHandle ? (
                  <Check className="w-3 h-3 shrink-0" style={{ color: 'var(--green-text)' }} />
                ) : (
                  <Copy className="w-3 h-3 shrink-0" />
                )}
              </button>
            )}
          </div>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text3)' }}>
            Trao đổi học tập an toàn với Admin hỗ trợ, bạn bè đã kết bạn, giáo viên và bạn cùng lớp
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {currentUser.role === 'admin' && (
            <button
              type="button"
              data-testid="admin-chat-reports-toggle"
              onClick={() => {
                const next = !showAdminReports;
                setShowAdminReports(next);
                if (next) void loadAdminReports();
              }}
              className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: showAdminReports ? 'var(--accent-soft)' : 'var(--card)',
                borderColor: showAdminReports ? 'var(--border2)' : 'var(--border)',
                color: showAdminReports ? 'var(--accent-text)' : 'var(--text2)',
              }}
            >
              <Flag className="w-3.5 h-3.5" />
              Báo cáo vi phạm
            </button>
          )}
          <button
            type="button"
            data-testid="open-friends-modal-btn"
            onClick={() => {
              void fetchFriendsOverview();
              setFriendsModalOpen(true);
            }}
            className="relative px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor:
                incomingFriendReqs.length > 0 ? 'var(--accent-soft)' : 'var(--card)',
              borderColor:
                incomingFriendReqs.length > 0 ? 'var(--border2)' : 'var(--border)',
              color:
                incomingFriendReqs.length > 0 ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Bạn bè
            {incomingFriendReqs.length > 0 && (
              <span
                data-testid="incoming-friend-reqs-badge"
                className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white inline-flex items-center justify-center tabular-nums"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {incomingFriendReqs.length}
              </span>
            )}
          </button>
          <button
            type="button"
            data-testid="open-blocked-users-btn"
            onClick={() => {
              void fetchContacts();
              setBlockedModalOpen(true);
            }}
            className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Đã chặn{blockedUsers.length > 0 ? ` (${blockedUsers.length})` : ''}
          </button>
          <button
            type="button"
            data-testid="open-new-chat-btn"
            onClick={() => {
              void fetchContacts();
              setNewChatOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shadow-xs hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <MessageSquarePlus className="w-4 h-4" />
            Tin nhắn mới
          </button>
        </div>
      </div>

      {!isOnline && (
        <div
          className="rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg2)',
            borderColor: 'var(--border2)',
            color: 'var(--text2)',
          }}
        >
          <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--red)' }} />
          <span>
            Đang mất kết nối mạng. Bạn vẫn xem được các tin đã tải, nhưng cần có mạng để gửi hoặc nhận tin mới.
          </span>
        </div>
      )}

      {/* Admin Safety Reports Drawer Panel */}
      {showAdminReports && currentUser.role === 'admin' ? (
        <div
          className="rounded-2xl border p-4 sm:p-5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          data-testid="admin-chat-reports-panel"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Báo cáo vi phạm trong Tin nhắn</h2>
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Danh sách báo cáo do người học gửi lên hệ thống để Admin rà soát
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAdminReports(false)}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Quay lại hộp thư
            </button>
          </div>
          {loadingAdminReports ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              Đang tải danh sách báo cáo...
            </div>
          ) : adminReports.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--text3)' }}>
              Hiện chưa có báo cáo vi phạm nào.
            </div>
          ) : (
            <div className="space-y-2">
              {adminReports.map((r) => (
                <div
                  key={r.id}
                  data-testid={`admin-report-item-${r.id}`}
                  className="p-3 rounded-xl border space-y-2 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {r.reporterDisplayName || r.reporterId} báo cáo{' '}
                      <span style={{ color: 'var(--red)' }}>
                        {r.reportedDisplayName || r.reportedUserId}
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                        style={{
                          backgroundColor:
                            r.status === 'open'
                              ? 'var(--amber-soft)'
                              : r.status === 'reviewed'
                                ? 'var(--green-soft)'
                                : 'var(--bg2)',
                          color:
                            r.status === 'open'
                              ? 'var(--amber-text)'
                              : r.status === 'reviewed'
                                ? 'var(--green-text)'
                                : 'var(--text3)',
                        }}
                      >
                        {r.status === 'open'
                          ? 'Chờ xử lý'
                          : r.status === 'reviewed'
                            ? 'Đã xử lý'
                            : 'Bỏ qua'}
                      </span>
                      <span style={{ color: 'var(--text3)' }}>
                        {formatRelativeTimeVi(r.createdAt)}
                      </span>
                    </div>
                  </div>
                  <div className="font-medium" style={{ color: 'var(--accent-text)' }}>
                    Lý do: {CHAT_REPORT_REASON_LABELS[r.reason] || r.reason}
                  </div>
                  {r.note && (
                    <div style={{ color: 'var(--text2)' }}>Ghi chú: {r.note}</div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {r.status !== 'reviewed' && (
                      <button
                        type="button"
                        data-testid={`report-mark-reviewed-${r.id}`}
                        disabled={updatingReportId === r.id}
                        onClick={() => void handleUpdateReportStatus(r.id, 'reviewed')}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: 'var(--green)' }}
                      >
                        Đánh dấu đã xử lý
                      </button>
                    )}
                    {r.status !== 'dismissed' && (
                      <button
                        type="button"
                        data-testid={`report-mark-dismissed-${r.id}`}
                        disabled={updatingReportId === r.id}
                        onClick={() => void handleUpdateReportStatus(r.id, 'dismissed')}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          color: 'var(--text2)',
                        }}
                      >
                        Bỏ qua
                      </button>
                    )}
                    {r.status !== 'open' && (
                      <button
                        type="button"
                        disabled={updatingReportId === r.id}
                        onClick={() => void handleUpdateReportStatus(r.id, 'open')}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          color: 'var(--text3)',
                        }}
                      >
                        Mở lại
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Main Split-Pane Workspace */
        <div
          className="rounded-2xl border overflow-hidden grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] h-[min(74vh,680px)] min-h-[480px]"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {/* LEFT PANE — CONVERSATIONS LIST */}
          <div
            className={`border-r flex flex-col min-h-0 ${
              selectedId ? 'hidden lg:flex' : 'flex'
            }`}
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="p-3 border-b space-y-2.5 shrink-0" style={{ borderColor: 'var(--border)' }}>
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text3)' }}
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm cuộc trò chuyện..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
              </div>
              {currentUser.role !== 'admin' && (
                <button
                  type="button"
                  data-testid="quick-support-chat-btn"
                  disabled={openingUserId !== null}
                  onClick={() => void openOrStartConversation({ support: true })}
                  className="w-full px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors hover:opacity-90 disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Headphones className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Nhắn Hỗ trợ Admin</span>
                  </span>
                  {openingUserId === '__support__' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <span className="text-[10.5px] opacity-80 shrink-0">Mở ngay</span>
                  )}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: 'var(--border)' }}>
              {loadingList ? (
                <div className="p-6 flex flex-col items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                  <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent-text)' }} />
                  <span>Đang tải hộp thư...</span>
                </div>
              ) : listError ? (
                <div className="p-5 text-center space-y-2.5">
                  <AlertCircle className="w-6 h-6 mx-auto" style={{ color: 'var(--red)' }} />
                  <p className="text-xs" style={{ color: 'var(--text2)' }}>
                    {listError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void fetchConversations()}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Thử tải lại
                  </button>
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-6 text-center space-y-3" data-testid="chat-empty-list">
                  <MessageCircle className="w-8 h-8 mx-auto opacity-35" style={{ color: 'var(--text3)' }} />
                  <div className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                    {searchTerm.trim()
                      ? 'Không có cuộc trò chuyện nào khớp từ khóa.'
                      : 'Chưa có cuộc trò chuyện nào'}
                  </div>
                  <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text3)' }}>
                    Bấm <strong>Bạn bè</strong> để kết bạn qua @username, hoặc bấm <strong>Tin nhắn mới</strong> để hỏi bài Admin, giáo viên và bạn cùng lớp.
                  </p>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const active = conv.id === selectedId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      data-testid={`conversation-item-${conv.id}`}
                      onClick={() => handleSelectConversation(conv.id)}
                      className="w-full p-3.5 text-left flex items-start gap-3 transition-colors cursor-pointer hover:bg-black/[0.025]"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        borderColor: 'var(--border)',
                      }}
                    >
                      <div
                        className="w-10 h-10 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
                        style={{
                          backgroundColor:
                            conv.peer?.role === 'admin' ? 'var(--accent)' : 'var(--bg2)',
                          borderColor: 'var(--border2)',
                          color: conv.peer?.role === 'admin' ? '#fff' : 'var(--accent-text)',
                        }}
                      >
                        {conv.peer?.role === 'admin' ? (
                          <ShieldCheck className="w-4.5 h-4.5" />
                        ) : (
                          (conv.title || 'W').trim().charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">{conv.title}</span>
                          <span className="text-[10.5px] shrink-0" style={{ color: 'var(--text3)' }}>
                            {formatRelativeTimeVi(conv.lastMessage?.createdAt || conv.updatedAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-xs truncate ${
                              conv.unreadCount > 0 ? 'font-semibold' : ''
                            }`}
                            style={{
                              color: conv.unreadCount > 0 ? 'var(--text)' : 'var(--text3)',
                            }}
                          >
                            {conv.lastMessage
                              ? `${conv.lastMessage.senderId === currentUser.id ? 'Bạn: ' : ''}${conv.lastMessage.body}`
                              : 'Chưa có tin nhắn nào'}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span
                              className="min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0 tabular-nums"
                              style={{ backgroundColor: 'var(--accent)' }}
                            >
                              {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                            </span>
                          )}
                        </div>
                        {(conv.isBlockedByMe || !conv.canSend || conv.peer?.role) && (
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            {conv.peer && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                              >
                                {formatRoleBadgeLabel(conv.peer.role)}
                              </span>
                            )}
                            {conv.isBlockedByMe && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold"
                                style={{ color: 'var(--red)', backgroundColor: 'var(--bg)' }}
                              >
                                Đã chặn
                              </span>
                            )}
                            {!conv.isBlockedByMe && !conv.canSend && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                                style={{ color: 'var(--text3)', backgroundColor: 'var(--bg)' }}
                              >
                                Chỉ xem lịch sử
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT PANE — ACTIVE THREAD */}
          <div
            className={`flex flex-col min-h-0 min-w-0 ${
              selectedId ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {!activeConversation ? (
              <div
                className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3"
                data-testid="chat-no-selection"
              >
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  <MessageCircle className="w-7 h-7" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <h2 className="text-base font-semibold">Chọn một cuộc trò chuyện</h2>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                    Bạn có thể hỏi nhanh Admin về bài học/tài khoản, kết bạn qua @username với người tự học, hoặc trao đổi với giáo viên và bạn cùng lớp ngay trên WordNest.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {currentUser.role !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => void openOrStartConversation({ support: true })}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Headphones className="w-4 h-4" />
                      Nhắn Hỗ trợ Admin
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      void fetchFriendsOverview();
                      setFriendsModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <UserPlus className="w-4 h-4" />
                    Kết bạn qua @username
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void fetchContacts();
                      setNewChatOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    Chọn người nhận
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div
                  className="px-4 py-3 border-b flex items-center justify-between gap-3 shrink-0"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      data-testid="mobile-chat-back-btn"
                      onClick={() => handleSelectConversation(null)}
                      aria-label="Quay lại danh sách cuộc trò chuyện"
                      className="lg:hidden w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text2)',
                      }}
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div
                      className="w-9 h-9 rounded-full border flex items-center justify-center text-xs font-bold shrink-0"
                      style={{
                        backgroundColor:
                          activeConversation.peer?.role === 'admin'
                            ? 'var(--accent)'
                            : 'var(--accent-soft)',
                        borderColor: 'var(--border2)',
                        color:
                          activeConversation.peer?.role === 'admin'
                            ? '#fff'
                            : 'var(--accent-text)',
                      }}
                    >
                      {activeConversation.peer?.role === 'admin' ? (
                        <ShieldCheck className="w-4.5 h-4.5" />
                      ) : (
                        (activeConversation.title || 'W').trim().charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-sm font-semibold truncate"
                        data-testid="active-chat-title"
                      >
                        {activeConversation.title}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                        {activeConversation.peer
                          ? `@${activeConversation.peer.username} · ${activeConversation.peer.relationLabel}`
                          : 'Cuộc trò chuyện học tập'}
                      </div>
                    </div>
                  </div>

                  {/* Safety Controls */}
                  {activeConversation.peer && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {activeConversation.peer.role !== 'admin' && (
                        <button
                          type="button"
                          data-testid="chat-block-toggle-btn"
                          disabled={blockBusyUserId === activeConversation.peer.id}
                          onClick={() =>
                            void handleToggleBlock(
                              activeConversation.peer!.id,
                              !activeConversation.isBlockedByMe
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          style={{
                            backgroundColor: activeConversation.isBlockedByMe
                              ? 'var(--accent-soft)'
                              : 'var(--bg)',
                            borderColor: 'var(--border)',
                            color: activeConversation.isBlockedByMe
                              ? 'var(--accent-text)'
                              : 'var(--text2)',
                          }}
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">
                            {activeConversation.isBlockedByMe ? 'Bỏ chặn' : 'Chặn'}
                          </span>
                        </button>
                      )}
                      {activeConversation.peer.role !== 'admin' && (
                        <button
                          type="button"
                          data-testid="chat-report-conv-btn"
                          onClick={() =>
                            setReportTarget({
                              targetUserId: activeConversation.peer!.id,
                              targetName: activeConversation.peer!.displayName,
                              conversationId: activeConversation.id,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg)',
                            borderColor: 'var(--border)',
                            color: 'var(--red)',
                          }}
                          title="Báo cáo người dùng này"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Báo cáo</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Messages Scroll Container */}
                <div
                  className="flex-1 overflow-y-auto p-4 space-y-3"
                  style={{ backgroundColor: 'var(--bg)' }}
                  data-testid="chat-messages-list"
                >
                  {hasMoreOlder && (
                    <div className="text-center">
                      <button
                        type="button"
                        disabled={loadingOlder}
                        onClick={() => void loadOlderMessages()}
                        className="px-3 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          color: 'var(--text2)',
                        }}
                      >
                        {loadingOlder ? 'Đang tải...' : 'Xem tin nhắn cũ hơn'}
                      </button>
                    </div>
                  )}

                  {loadingMessages ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                      <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent-text)' }} />
                      <span>Đang tải tin nhắn...</span>
                    </div>
                  ) : threadError ? (
                    <div className="py-10 text-center space-y-2.5">
                      <AlertCircle className="w-6 h-6 mx-auto" style={{ color: 'var(--red)' }} />
                      <p className="text-xs" style={{ color: 'var(--text2)' }}>
                        {threadError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadMessagesFull(activeConversation.id)}
                        className="px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Tải lại
                      </button>
                    </div>
                  ) : messages.length === 0 && visiblePendingForThread.length === 0 ? (
                    <div className="py-12 text-center space-y-2" data-testid="chat-empty-thread">
                      <p className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                        Chưa có tin nhắn nào trong cuộc trò chuyện này.
                      </p>
                      <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
                        Gửi lời chào hoặc bấm biểu tượng kẹp giấy để đính kèm từ vựng / câu hỏi cần trao đổi.
                      </p>
                    </div>
                  ) : (
                    <>
                      {messages.map((msg) => {
                        const mine = msg.senderId === currentUser.id;
                        const isLatestMine = mine && msg.id === latestOwnMessageId;
                        const seenByPeer = Boolean(
                          isLatestMine &&
                            activeConversation.peerLastReadAt &&
                            activeConversation.peerLastReadAt >= msg.createdAt
                        );
                        return (
                          <div
                            key={msg.id}
                            data-testid={`chat-msg-${mine ? 'mine' : 'peer'}`}
                            className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="group flex items-end gap-1.5 max-w-[85%] sm:max-w-[75%]">
                              <div
                                className="rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap border"
                                style={{
                                  backgroundColor: mine ? 'var(--accent)' : 'var(--card)',
                                  borderColor: mine ? 'transparent' : 'var(--border)',
                                  color: mine ? '#ffffff' : 'var(--text)',
                                }}
                              >
                                {msg.contentRef && (
                                  <button
                                    type="button"
                                    data-testid="chat-content-ref-card"
                                    onClick={() => handleOpenContentRef(msg.contentRef!)}
                                    className="mb-2 w-full rounded-xl px-2.5 py-2 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-opacity hover:opacity-90 border"
                                    style={{
                                      backgroundColor: mine
                                        ? 'rgba(255,255,255,0.16)'
                                        : 'var(--accent-soft)',
                                      borderColor: mine
                                        ? 'rgba(255,255,255,0.28)'
                                        : 'var(--border2)',
                                      color: mine ? '#ffffff' : 'var(--accent-text)',
                                    }}
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      {msg.contentRef.type === 'word' ? (
                                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                                      ) : (
                                        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      <span className="min-w-0">
                                        <span className="block font-semibold truncate">
                                          {msg.contentRef.title}
                                        </span>
                                        {msg.contentRef.subtitle && (
                                          <span className="block text-[10.5px] opacity-85 truncate">
                                            {msg.contentRef.subtitle}
                                          </span>
                                        )}
                                      </span>
                                    </span>
                                    <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
                                  </button>
                                )}
                                <span>{msg.body}</span>
                              </div>

                              {!mine && activeConversation.peer && activeConversation.peer.role !== 'admin' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReportTarget({
                                      targetUserId: msg.senderId,
                                      targetName: msg.senderDisplayName,
                                      conversationId: activeConversation.id,
                                      messageId: msg.id,
                                      messagePreview: msg.body,
                                    })
                                  }
                                  title="Báo cáo tin nhắn này"
                                  aria-label="Báo cáo tin nhắn này"
                                  className="opacity-40 group-hover:opacity-100 focus:opacity-100 p-1 rounded-lg cursor-pointer transition-opacity shrink-0"
                                  style={{ color: 'var(--text3)' }}
                                >
                                  <Flag className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            <div
                              className="mt-1 px-1 flex items-center gap-1.5 text-[10.5px]"
                              style={{ color: 'var(--text3)' }}
                            >
                              <span>{formatMessageClock(msg.createdAt)}</span>
                              {isLatestMine && (
                                <span
                                  className="inline-flex items-center gap-0.5 font-medium"
                                  data-testid="chat-read-receipt"
                                >
                                  {seenByPeer ? (
                                    <>
                                      <CheckCheck className="w-3 h-3" style={{ color: 'var(--accent-text)' }} />
                                      <span>Đã xem</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>Đã gửi</span>
                                    </>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Optimistic Sending / Failed Messages */}
                      {visiblePendingForThread.map((item) => (
                        <div
                          key={item.clientMessageId}
                          data-testid={`chat-pending-${item.status}`}
                          className="flex flex-col items-end"
                        >
                          <div
                            className="max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap border opacity-85"
                            style={{
                              backgroundColor:
                                item.status === 'failed' ? 'var(--card)' : 'var(--accent)',
                              borderColor:
                                item.status === 'failed' ? 'var(--red)' : 'transparent',
                              color: item.status === 'failed' ? 'var(--text)' : '#ffffff',
                            }}
                          >
                            {item.body}
                          </div>
                          <div className="mt-1 px-1 flex items-center gap-2 text-[11px]">
                            {item.status === 'sending' ? (
                              <span className="inline-flex items-center gap-1" style={{ color: 'var(--text3)' }}>
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Đang gửi...
                              </span>
                            ) : (
                              <>
                                <span style={{ color: 'var(--red)' }}>
                                  {item.errorText || 'Gửi thất bại'}
                                </span>
                                <button
                                  type="button"
                                  data-testid="chat-retry-send-btn"
                                  onClick={() => void dispatchSendMessage(item)}
                                  className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                                  style={{ color: 'var(--accent-text)' }}
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Thử lại
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingMsgs((prev) =>
                                      prev.filter((p) => p.clientMessageId !== item.clientMessageId)
                                    )
                                  }
                                  className="inline-flex items-center gap-0.5 cursor-pointer"
                                  style={{ color: 'var(--text3)' }}
                                  aria-label="Xóa tin nhắn lỗi"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer */}
                <ChatComposer
                  disabled={Boolean(composerDisabledReason)}
                  disabledReason={composerDisabledReason}
                  sending={visiblePendingForThread.some((p) => p.status === 'sending')}
                  onSend={handleSendNew}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <NewConversationModal
        open={newChatOpen}
        currentUser={currentUser}
        contacts={contacts}
        classRooms={classRooms}
        loading={loadingContacts}
        openingUserId={openingUserId}
        onClose={() => setNewChatOpen(false)}
        onStartSupport={() => openOrStartConversation({ support: true })}
        onOpenClassRoom={(room) =>
          openOrStartConversation({ kind: 'class_group', classId: room.classId })
        }
        onOpenFriendsModal={() => {
          void fetchFriendsOverview();
          setFriendsModalOpen(true);
        }}
        onSelectContact={(peer) => openOrStartConversation({ targetUserId: peer.id })}
      />

      <FriendsModal
        open={friendsModalOpen}
        currentUser={currentUser}
        friends={friendsList}
        incomingRequests={incomingFriendReqs}
        outgoingRequests={outgoingFriendReqs}
        recentRequests={recentFriendReqs}
        loading={loadingFriends}
        onClose={() => setFriendsModalOpen(false)}
        onRefresh={async () => {
          await Promise.all([
            fetchFriendsOverview(),
            fetchContacts(),
            fetchConversations({ silent: true }),
            selectedId ? loadMessagesFull(selectedId, { silent: true }) : Promise.resolve(),
          ]);
          broadcastSync('friends', selectedId || undefined);
        }}
        onOpenChatWithUser={(userId) => openOrStartConversation({ targetUserId: userId })}
        onBlockUser={(userId) => handleToggleBlock(userId, true)}
        onNotify={(msg, tone) => showToast(msg, tone)}
      />

      <ChatReportModal
        open={Boolean(reportTarget)}
        targetName={reportTarget?.targetName || ''}
        messagePreview={reportTarget?.messagePreview}
        submitting={submittingReport}
        onClose={() => setReportTarget(null)}
        onSubmit={handleSubmitReport}
      />

      <BlockedUsersModal
        open={blockedModalOpen}
        blockedUsers={blockedUsers}
        busyUserId={blockBusyUserId}
        onClose={() => setBlockedModalOpen(false)}
        onUnblock={(uid) => handleToggleBlock(uid, false)}
      />
    </section>
  );
}
