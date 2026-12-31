'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Copy,
  Loader2,
  MessageCircle,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { PublicAuthUser } from '@/lib/auth-db.server';
import { useDialogA11y } from '@/lib/use-focus-trap';
import {
  CHAT_FRIEND_REQUEST_STATUS_LABELS,
  CHAT_LIMITS,
  formatRoleBadgeLabel,
  formatWordNestHandle,
  normalizeFriendHandleQuery,
  type ChatFriendDTO,
  type ChatFriendLookupResult,
  type ChatFriendRequestAction,
  type ChatFriendRequestDTO,
  type ChatFriendRequestStatus,
} from '@/lib/chat-types';

interface FriendsModalProps {
  open: boolean;
  currentUser: PublicAuthUser;
  friends: ChatFriendDTO[];
  incomingRequests: ChatFriendRequestDTO[];
  outgoingRequests: ChatFriendRequestDTO[];
  recentRequests?: ChatFriendRequestDTO[];
  loading: boolean;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onOpenChatWithUser: (userId: string) => Promise<void>;
  onBlockUser: (userId: string) => Promise<void>;
  onNotify: (message: string, tone?: 'default' | 'success' | 'error') => void;
}

function getRequestStatusBadgeStyle(status: ChatFriendRequestStatus): {
  backgroundColor: string;
  color: string;
} {
  switch (status) {
    case 'accepted':
      return { backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' };
    case 'declined':
      return { backgroundColor: 'var(--bg2)', color: 'var(--red)' };
    case 'cancelled':
      return { backgroundColor: 'var(--bg2)', color: 'var(--text3)' };
    default:
      return { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' };
  }
}

export function FriendsModal({
  open,
  currentUser,
  friends,
  incomingRequests,
  outgoingRequests,
  recentRequests = [],
  loading,
  onClose,
  onRefresh,
  onOpenChatWithUser,
  onBlockUser,
  onNotify,
}: FriendsModalProps) {
  const [subTab, setSubTab] = useState<'add' | 'requests' | 'friends'>(
    incomingRequests.length > 0 ? 'requests' : 'add'
  );
  const [prevOpen, setPrevOpen] = useState(open);
  const [userPickedTab, setUserPickedTab] = useState(false);
  const [handleInput, setHandleInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<ChatFriendLookupResult | null>(null);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(open, dialogRef);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setUserPickedTab(false);
      setSubTab(incomingRequests.length > 0 ? 'requests' : 'add');
      setLookupError(null);
      setLookupResult(null);
      setSentNotice(null);
    }
  } else if (
    open &&
    !userPickedTab &&
    subTab === 'add' &&
    incomingRequests.length > 0 &&
    !handleInput.trim() &&
    !lookupResult
  ) {
    setSubTab('requests');
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const myHandle = formatWordNestHandle(currentUser.username);

  const handleCopyMyHandle = async () => {
    try {
      await navigator.clipboard.writeText(myHandle);
      setCopiedHandle(true);
      onNotify(`Đã sao chép mã WordNest: ${myHandle}`, 'success');
      window.setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      onNotify(`Mã WordNest của bạn: ${myHandle}`, 'default');
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = handleInput.trim();
    if (!clean) return;
    setLookupError(null);
    setLookupResult(null);
    setSentNotice(null);

    const parsedLocal = normalizeFriendHandleQuery(clean);
    if (!parsedLocal.ok) {
      setLookupError(parsedLocal.error);
      return;
    }
    if (parsedLocal.username === currentUser.username.toLowerCase()) {
      setLookupError(
        `Đây là mã WordNest của chính bạn (${myHandle}). Hãy bấm "Sao chép" ở trên để gửi cho bạn học kết bạn.`
      );
      return;
    }

    setSearching(true);
    try {
      const res = await fetch(
        `/api/chat/friends/lookup?handle=${encodeURIComponent(clean)}`,
        { cache: 'no-store' }
      );
      const data = (await res.json().catch(() => ({}))) as ChatFriendLookupResult & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tìm tài khoản lúc này.');
      }
      setLookupResult({ found: Boolean(data.found), user: data.user });
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Lỗi tìm kiếm tài khoản.');
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (targetUserId: string, targetUsername?: string) => {
    setBusyKey(`send:${targetUserId}`);
    setSentNotice(null);
    try {
      const res = await fetch('/api/chat/friends/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUserId,
          note: noteInput.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        autoAccepted?: boolean;
        alreadyFriends?: boolean;
        deduplicated?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể gửi lời mời kết bạn.');
      }
      const handleText = targetUsername ? `@${targetUsername}` : 'người học này';
      if (data.autoAccepted) {
        const msg = `Hai bạn đã trở thành bạn bè (${handleText})! Giờ có thể nhắn tin riêng.`;
        onNotify(msg, 'success');
        setSentNotice(msg);
      } else if (data.alreadyFriends) {
        const msg = `Hai bạn đã là bạn bè trên WordNest (${handleText}).`;
        onNotify(msg, 'default');
        setSentNotice(msg);
      } else if (data.deduplicated) {
        const msg = `Bạn đã gửi lời mời kết bạn tới ${handleText} trước đó và đang chờ chấp nhận.`;
        onNotify(msg, 'default');
        setSentNotice(msg);
      } else {
        const msg = `Đã gửi lời mời kết bạn tới ${handleText}. Khi người kia chấp nhận, hai bạn sẽ nhắn riêng được ngay.`;
        onNotify('Đã gửi lời mời kết bạn!', 'success');
        setSentNotice(msg);
      }
      setNoteInput('');
      setLookupResult(null);
      setHandleInput('');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gửi lời mời thất bại.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRequestAction = async (
    requestId: string,
    action: ChatFriendRequestAction
  ) => {
    setBusyKey(`req:${requestId}`);
    try {
      const res = await fetch(`/api/chat/friends/requests/${encodeURIComponent(requestId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể xử lý lời mời kết bạn.');
      }
      if (action === 'accept') {
        onNotify('Đã chấp nhận lời mời kết bạn! Hai bạn có thể nhắn riêng ngay.', 'success');
      } else if (action === 'decline') {
        onNotify('Đã từ chối lời mời kết bạn.', 'default');
      } else {
        onNotify('Đã hủy lời mời kết bạn.', 'default');
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Thao tác thất bại.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnfriend = async (friend: ChatFriendDTO) => {
    setBusyKey(`unfriend:${friend.userId}`);
    try {
      const res = await fetch('/api/chat/friends', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId: friend.userId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể gỡ kết bạn.');
      }
      onNotify(`Đã gỡ kết bạn với ${friend.displayName}. Lịch sử tin cũ vẫn được giữ.`, 'default');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gỡ kết bạn thất bại.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const pendingTotal = incomingRequests.length + outgoingRequests.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="friends-modal-title"
      data-testid="friends-modal"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <UserPlus className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 id="friends-modal-title" className="text-base font-semibold truncate">
                Bạn bè &amp; Lời mời kết bạn
              </h2>
              <p className="text-xs truncate" style={{ color: 'var(--text3)' }}>
                Kết bạn qua mã WordNest để nhắn tin học tập dù không cùng lớp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shareable Handle Strip */}
        <div
          className="px-5 py-2.5 border-b flex items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="min-w-0 truncate">
            <span style={{ color: 'var(--text3)' }}>Mã WordNest của bạn: </span>
            <strong
              data-testid="my-wordnest-handle"
              className="font-mono"
              style={{ color: 'var(--accent-text)' }}
            >
              {myHandle}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyMyHandle()}
            className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            {copiedHandle ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copiedHandle ? 'Đã chép' : 'Sao chép'}
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-4 pt-3 pb-2 border-b flex items-center gap-1.5" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            data-testid="friends-tab-add"
            onClick={() => {
              setUserPickedTab(true);
              setSubTab('add');
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: subTab === 'add' ? 'var(--accent-soft)' : 'transparent',
              color: subTab === 'add' ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            Tìm &amp; Kết bạn
          </button>
          <button
            type="button"
            data-testid="friends-tab-requests"
            onClick={() => {
              setUserPickedTab(true);
              setSubTab('requests');
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: subTab === 'requests' ? 'var(--accent-soft)' : 'transparent',
              color: subTab === 'requests' ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            Lời mời
            {pendingTotal > 0 && (
              <span
                className="px-1.5 py-0.5 rounded-full text-[10px] font-bold text-white"
                style={{
                  backgroundColor:
                    incomingRequests.length > 0 ? 'var(--accent)' : 'var(--text3)',
                }}
              >
                {pendingTotal}
              </span>
            )}
          </button>
          <button
            type="button"
            data-testid="friends-tab-list"
            onClick={() => {
              setUserPickedTab(true);
              setSubTab('friends');
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: subTab === 'friends' ? 'var(--accent-soft)' : 'transparent',
              color: subTab === 'friends' ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            Bạn bè ({friends.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {subTab === 'add' && (
            <div className="space-y-4">
              <form onSubmit={(e) => void handleLookup(e)} className="space-y-2.5">
                <label
                  htmlFor="friend-handle-search"
                  className="block text-xs font-semibold"
                  style={{ color: 'var(--text2)' }}
                >
                  Nhập chính xác tên người dùng WordNest (VD: @hocvien2)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--text3)' }}
                    />
                    <input
                      id="friend-handle-search"
                      data-testid="friend-lookup-input"
                      type="text"
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      placeholder="@username hoặc WN-username..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border text-sm focus:outline-none"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    data-testid="friend-lookup-btn"
                    disabled={searching || !handleInput.trim()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Tìm'}
                  </button>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Để tránh dò tìm hàng loạt và lộ email, WordNest chỉ tìm khi nhập đúng tên người dùng.
                </p>
              </form>

              {sentNotice && (
                <div
                  data-testid="friend-request-sent-notice"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--green-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--green-text)',
                  }}
                >
                  {sentNotice}
                </div>
              )}

              {lookupError && (
                <div
                  data-testid="friend-lookup-error"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--red)',
                    color: 'var(--red)',
                  }}
                >
                  {lookupError}
                </div>
              )}

              {lookupResult && !lookupResult.found && (
                <div
                  data-testid="friend-lookup-not-found"
                  className="rounded-xl border p-4 text-center text-xs"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text2)',
                  }}
                >
                  Không tìm thấy tài khoản phù hợp hoặc tài khoản này không khả dụng để kết bạn.
                </div>
              )}

              {lookupResult?.found && lookupResult.user && (
                <div
                  data-testid="friend-lookup-result"
                  className="rounded-xl border p-4 space-y-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-full border flex items-center justify-center text-sm font-bold shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--border2)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        {lookupResult.user.displayName.trim().charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">
                          {lookupResult.user.displayName}
                        </div>
                        <div className="text-[11.5px] truncate" style={{ color: 'var(--text3)' }}>
                          @{lookupResult.user.username} · {formatRoleBadgeLabel(lookupResult.user.role)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {lookupResult.user.relation === 'blocked' ? (
                    <div className="text-xs font-medium" style={{ color: 'var(--red)' }}>
                      Bạn đang chặn tài khoản này. Hãy bỏ chặn trong mục &ldquo;Đã chặn&rdquo; nếu muốn kết nối lại.
                    </div>
                  ) : lookupResult.user.relation === 'friends' ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: 'var(--green-text)' }}>
                        <UserCheck className="w-3.5 h-3.5" />
                        Đã là bạn bè
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await onOpenChatWithUser(lookupResult.user!.id);
                          onClose();
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Nhắn tin
                      </button>
                    </div>
                  ) : lookupResult.user.relation === 'outgoing_pending' ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                        Đã gửi lời mời — đang chờ người kia chấp nhận
                      </span>
                      {lookupResult.user.pendingRequestId && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={async () => {
                            await handleRequestAction(lookupResult.user!.pendingRequestId!, 'cancel');
                            setLookupResult(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--text2)',
                          }}
                        >
                          Hủy lời mời
                        </button>
                      )}
                    </div>
                  ) : lookupResult.user.relation === 'incoming_pending' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium" style={{ color: 'var(--accent-text)' }}>
                        Người này đã gửi lời mời kết bạn cho bạn!
                      </span>
                      {lookupResult.user.pendingRequestId && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={async () => {
                              await handleRequestAction(lookupResult.user!.pendingRequestId!, 'accept');
                              setLookupResult(null);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                            style={{ backgroundColor: 'var(--green)' }}
                          >
                            Chấp nhận
                          </button>
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={async () => {
                              await handleRequestAction(lookupResult.user!.pendingRequestId!, 'decline');
                              setLookupResult(null);
                            }}
                            className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border)',
                              color: 'var(--text2)',
                            }}
                          >
                            Từ chối
                          </button>
                        </div>
                      )}
                    </div>
                  ) : lookupResult.user.role === 'admin' ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs" style={{ color: 'var(--text2)' }}>
                        Tài khoản hỗ trợ Admin có thể nhắn trực tiếp ngay.
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await onOpenChatWithUser(lookupResult.user!.id);
                          onClose();
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        Nhắn Admin
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {!lookupResult.user.canChatNow && (
                        <p className="text-[11.5px]" style={{ color: 'var(--text2)' }}>
                          Chưa kết bạn — cần gửi lời mời và chờ người kia chấp nhận trước khi nhắn riêng.
                        </p>
                      )}
                      <div className="space-y-1">
                        <input
                          type="text"
                          maxLength={CHAT_LIMITS.MAX_FRIEND_NOTE_LENGTH}
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Lời nhắn làm quen ngắn (không bắt buộc, VD: Cùng ôn TOEIC 600 nhé!)"
                          className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        />
                        {noteInput.length > 0 && (
                          <div className="text-right text-[10.5px]" style={{ color: 'var(--text3)' }}>
                            {noteInput.length}/{CHAT_LIMITS.MAX_FRIEND_NOTE_LENGTH}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {lookupResult.user.canChatNow && (
                          <button
                            type="button"
                            onClick={async () => {
                              await onOpenChatWithUser(lookupResult.user!.id);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border)',
                              color: 'var(--text2)',
                            }}
                          >
                            Nhắn (cùng lớp)
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="send-friend-request-btn"
                          disabled={busyKey === `send:${lookupResult.user.id}`}
                          onClick={() =>
                            void handleSendRequest(
                              lookupResult.user!.id,
                              lookupResult.user!.username
                            )
                          }
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          {busyKey === `send:${lookupResult.user.id}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UserPlus className="w-3.5 h-3.5" />
                          )}
                          Gửi lời mời kết bạn
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {subTab === 'requests' && (
            <div className="space-y-4">
              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang tải lời mời kết bạn...
                </div>
              ) : incomingRequests.length === 0 &&
                outgoingRequests.length === 0 &&
                recentRequests.length === 0 ? (
                <div className="py-10 text-center text-xs" style={{ color: 'var(--text3)' }}>
                  Hiện chưa có lời mời kết bạn nào.
                </div>
              ) : (
                <>
                  {incomingRequests.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                        Lời mời gửi đến bạn ({incomingRequests.length})
                      </div>
                      {incomingRequests.map((req) => (
                        <div
                          key={req.id}
                          data-testid={`incoming-friend-req-${req.peer.username}`}
                          className="p-3 rounded-xl border space-y-2"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{req.peer.displayName}</div>
                              <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                                @{req.peer.username} · {formatRoleBadgeLabel(req.peer.role)}
                              </div>
                            </div>
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                              style={getRequestStatusBadgeStyle(req.status)}
                            >
                              {CHAT_FRIEND_REQUEST_STATUS_LABELS[req.status]}
                            </span>
                          </div>
                          {req.note && (
                            <p className="text-xs italic break-words" style={{ color: 'var(--text2)' }}>
                              “{req.note}”
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              data-testid={`accept-friend-req-${req.peer.username}`}
                              disabled={busyKey === `req:${req.id}`}
                              onClick={() => void handleRequestAction(req.id, 'accept')}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                              style={{ backgroundColor: 'var(--green)' }}
                            >
                              Chấp nhận
                            </button>
                            <button
                              type="button"
                              data-testid={`decline-friend-req-${req.peer.username}`}
                              disabled={busyKey === `req:${req.id}`}
                              onClick={() => void handleRequestAction(req.id, 'decline')}
                              className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50"
                              style={{
                                backgroundColor: 'var(--card)',
                                borderColor: 'var(--border)',
                                color: 'var(--text2)',
                              }}
                            >
                              Từ chối
                            </button>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={async () => {
                                await onBlockUser(req.peer.id);
                                await onRefresh();
                              }}
                              className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: 'var(--card)',
                                borderColor: 'var(--border)',
                                color: 'var(--red)',
                              }}
                            >
                              <Ban className="w-3 h-3" />
                              Chặn
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {outgoingRequests.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                        Lời mời bạn đã gửi ({outgoingRequests.length})
                      </div>
                      {outgoingRequests.map((req) => (
                        <div
                          key={req.id}
                          data-testid={`outgoing-friend-req-${req.peer.username}`}
                          className="p-3 rounded-xl border space-y-2"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{req.peer.displayName}</div>
                              <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                                @{req.peer.username} · Đang chờ phản hồi
                              </div>
                            </div>
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                              style={getRequestStatusBadgeStyle(req.status)}
                            >
                              {CHAT_FRIEND_REQUEST_STATUS_LABELS[req.status]}
                            </span>
                          </div>
                          {req.note && (
                            <p className="text-xs italic break-words" style={{ color: 'var(--text2)' }}>
                              “{req.note}”
                            </p>
                          )}
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              data-testid={`cancel-friend-req-${req.peer.username}`}
                              disabled={busyKey === `req:${req.id}`}
                              onClick={() => void handleRequestAction(req.id, 'cancel')}
                              className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                              style={{
                                backgroundColor: 'var(--card)',
                                borderColor: 'var(--border)',
                                color: 'var(--text2)',
                              }}
                            >
                              Hủy lời mời
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {recentRequests.length > 0 && (
                    <div className="space-y-2">
                      <div
                        className="text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1"
                        style={{ color: 'var(--text3)' }}
                      >
                        <Clock className="w-3 h-3" />
                        Lịch sử lời mời gần đây ({recentRequests.length})
                      </div>
                      {recentRequests.map((req) => (
                        <div
                          key={req.id}
                          data-testid={`recent-friend-req-${req.status}-${req.peer.username}`}
                          className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {req.peer.displayName}{' '}
                              <span className="font-normal" style={{ color: 'var(--text3)' }}>
                                (@{req.peer.username})
                              </span>
                            </div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                              {req.direction === 'outgoing' ? 'Bạn đã gửi lời mời' : 'Gửi lời mời tới bạn'}
                            </div>
                          </div>
                          <span
                            className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0"
                            style={getRequestStatusBadgeStyle(req.status)}
                          >
                            {CHAT_FRIEND_REQUEST_STATUS_LABELS[req.status]}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {subTab === 'friends' && (
            <div className="space-y-2">
              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang tải danh sách bạn bè...
                </div>
              ) : friends.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Users className="w-7 h-7 mx-auto opacity-40" style={{ color: 'var(--text3)' }} />
                  <p className="text-xs" style={{ color: 'var(--text3)' }}>
                    Bạn chưa kết bạn với tài khoản tự học nào. Chuyển sang mục <strong>Tìm &amp; Kết bạn</strong> để gửi lời mời qua tên người dùng.
                  </p>
                </div>
              ) : (
                friends.map((friend) => (
                  <div
                    key={friend.userId}
                    data-testid={`friend-item-${friend.username}`}
                    className="p-3 rounded-xl border flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{friend.displayName}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                        @{friend.username} · {formatRoleBadgeLabel(friend.role)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`chat-friend-${friend.username}`}
                        onClick={async () => {
                          await onOpenChatWithUser(friend.userId);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Nhắn
                      </button>
                      <button
                        type="button"
                        data-testid={`unfriend-${friend.username}`}
                        disabled={busyKey === `unfriend:${friend.userId}`}
                        onClick={() => void handleUnfriend(friend)}
                        title="Gỡ kết bạn (giữ nguyên lịch sử chat cũ)"
                        aria-label={`Gỡ kết bạn với ${friend.displayName}`}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          color: 'var(--text2)',
                        }}
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span className="sm:hidden">Gỡ</span>
                        <span className="hidden sm:inline">Gỡ bạn</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
