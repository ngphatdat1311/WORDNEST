'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Ban,
  GraduationCap,
  Headphones,
  Loader2,
  MessageSquarePlus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  formatRoleBadgeLabel,
  type ChatClassRoomSummary,
  type ChatPeerSummary,
} from '@/lib/chat-types';
import { useDialogA11y } from '@/lib/use-focus-trap';
import type { PublicAuthUser } from '@/lib/auth-db.server';

interface NewConversationModalProps {
  open: boolean;
  currentUser: PublicAuthUser;
  contacts: ChatPeerSummary[];
  classRooms?: ChatClassRoomSummary[];
  loading: boolean;
  openingUserId: string | null;
  onClose: () => void;
  onStartSupport: () => Promise<void>;
  onOpenClassRoom?: (room: ChatClassRoomSummary) => Promise<void>;
  onOpenFriendsModal?: () => void;
  onSelectContact: (peer: ChatPeerSummary) => Promise<void>;
}

export function NewConversationModal({
  open,
  currentUser,
  contacts,
  classRooms = [],
  loading,
  openingUserId,
  onClose,
  onStartSupport,
  onOpenClassRoom,
  onOpenFriendsModal,
  onSelectContact,
}: NewConversationModalProps) {
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(open, dialogRef);

  const filteredClassRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return classRooms;
    return classRooms.filter(
      (r) =>
        r.className.toLowerCase().includes(q) ||
        r.clubName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q)
    );
  }, [classRooms, query]);

  const { supportContacts, classContacts } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = contacts.filter((c) => {
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.relationLabel.toLowerCase().includes(q) ||
        (c.classNames || []).some((cn) => cn.toLowerCase().includes(q))
      );
    });
    const support = filtered.filter((c) => c.role === 'admin');
    const rest = filtered.filter((c) => c.role !== 'admin');
    return { supportContacts: support, classContacts: rest };
  }, [contacts, query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-chat-modal-title"
      data-testid="new-conversation-modal"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <MessageSquarePlus className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 id="new-chat-modal-title" className="text-base font-semibold truncate">
                Cuộc trò chuyện mới
              </h2>
              <p className="text-xs truncate" style={{ color: 'var(--text3)' }}>
                Hiển thị Admin hỗ trợ, bạn bè đã kết bạn và thành viên cùng lớp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80 shrink-0"
            style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {currentUser.role !== 'admin' && (
            <button
              type="button"
              data-testid="start-admin-support-btn"
              disabled={openingUserId !== null}
              onClick={() => void onStartSupport()}
              className="w-full p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-all hover:opacity-95 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold" style={{ color: 'var(--accent-text)' }}>
                    Nhắn Hỗ trợ WordNest (Admin)
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                    Hỏi về tài khoản, lộ trình học, đề thi hoặc báo lỗi
                  </div>
                </div>
              </div>
              {openingUserId === '__support__' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: 'var(--accent-text)' }} />
              ) : (
                <Headphones className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              )}
            </button>
          )}

          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                currentUser.role === 'admin'
                  ? 'Tìm theo tên hoặc tên đăng nhập...'
                  : 'Tìm bạn bè, giáo viên, bạn cùng lớp...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl border text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent-text)' }} />
              <span>Đang tải danh sách liên hệ hợp lệ...</span>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredClassRooms.length > 0 && onOpenClassRoom && (
                <div className="space-y-1.5" data-testid="chat-class-rooms-section">
                  <div className="text-[11px] font-semibold uppercase tracking-wide px-1" style={{ color: 'var(--text3)' }}>
                    Phòng chat nhóm lớp ({filteredClassRooms.length})
                  </div>
                  {filteredClassRooms.map((room) => {
                    const busy = openingUserId === `class:${room.classId}`;
                    return (
                      <button
                        key={room.classId}
                        type="button"
                        data-testid={`class-room-row-${room.classId}`}
                        disabled={openingUserId !== null}
                        onClick={() => void onOpenClassRoom(room)}
                        className="w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer hover:bg-black/[0.03] disabled:opacity-60"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border"
                            style={{
                              backgroundColor: 'var(--wood-soft)',
                              borderColor: 'var(--border2)',
                              color: 'var(--wood)',
                            }}
                          >
                            <GraduationCap className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">Lớp {room.className}</div>
                            <div className="text-[11.5px] truncate mt-0.5" style={{ color: 'var(--text3)' }}>
                              {room.clubName} · {room.memberCount} thành viên
                            </div>
                          </div>
                        </div>
                        {busy ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: 'var(--accent-text)' }} />
                        ) : (
                          <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--accent-text)' }}>
                            Vào phòng
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {currentUser.role === 'admin' && supportContacts.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide px-1" style={{ color: 'var(--text3)' }}>
                    Quản trị viên khác
                  </div>
                  {supportContacts.map((peer) => (
                    <ContactRow
                      key={peer.id}
                      peer={peer}
                      busy={openingUserId === peer.id}
                      disabled={openingUserId !== null}
                      onSelect={onSelectContact}
                    />
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                      {currentUser.role === 'admin'
                        ? `Tài khoản WordNest (${classContacts.length})`
                        : `Bạn bè · Giáo viên · Lớp học (${classContacts.length})`}
                    </span>
                </div>

                {classContacts.length === 0 ? (
                  <div
                    className="rounded-xl border p-4 text-center space-y-2"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <Users className="w-6 h-6 mx-auto" style={{ color: 'var(--text3)' }} />
                    <div className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                      {query.trim()
                        ? 'Không tìm thấy liên hệ phù hợp.'
                        : currentUser.role === 'admin'
                          ? 'Chưa có tài khoản người học nào khác.'
                          : 'Bạn chưa có bạn bè hoặc lớp học nào.'}
                    </div>
                    {!query.trim() && currentUser.role !== 'admin' && (
                      <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text3)' }}>
                        Bạn có thể gửi lời mời kết bạn bằng mã WordNest (@username) hoặc tham gia lớp học bằng mã 6 ký tự để bắt đầu nhắn tin.
                      </p>
                    )}
                    {!query.trim() && currentUser.role !== 'admin' && (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {onOpenFriendsModal && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenFriendsModal();
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-white cursor-pointer"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Kết bạn qua @username
                          </button>
                        )}
                        <Link
                          href="/giao-vien"
                          onClick={onClose}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                        >
                          <GraduationCap className="w-3.5 h-3.5" />
                          Nhập mã lớp học / CLB
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {classContacts.map((peer) => (
                      <ContactRow
                        key={peer.id}
                        peer={peer}
                        busy={openingUserId === peer.id}
                        disabled={openingUserId !== null}
                        onSelect={onSelectContact}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ContactRow({
  peer,
  busy,
  disabled,
  onSelect,
}: {
  peer: ChatPeerSummary;
  busy: boolean;
  disabled: boolean;
  onSelect: (peer: ChatPeerSummary) => Promise<void>;
}) {
  const blocked = Boolean(peer.isBlockedByMe);
  return (
    <button
      type="button"
      data-testid={`contact-row-${peer.username}`}
      disabled={disabled || blocked}
      onClick={() => void onSelect(peer)}
      className="w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer hover:bg-black/[0.03] disabled:opacity-60 disabled:cursor-not-allowed"
      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border2)',
            color: 'var(--accent-text)',
          }}
        >
          {(peer.displayName || peer.username || 'U').trim().charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-semibold truncate">{peer.displayName}</span>
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
            >
              {formatRoleBadgeLabel(peer.role)}
            </span>
          </div>
          <div className="text-[11.5px] truncate mt-0.5" style={{ color: 'var(--text3)' }}>
            @{peer.username} · {peer.relationLabel}
          </div>
        </div>
      </div>
      {busy ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: 'var(--accent-text)' }} />
      ) : blocked ? (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium shrink-0" style={{ color: 'var(--red)' }}>
          <Ban className="w-3.5 h-3.5" />
          Đã chặn
        </span>
      ) : (
        <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--accent-text)' }}>
          Nhắn
        </span>
      )}
    </button>
  );
}
