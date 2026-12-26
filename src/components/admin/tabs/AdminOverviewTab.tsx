'use client';

import React from 'react';
import {
  CheckCircle2,
  Cloud,
  Database,
  GraduationCap,
  HardDrive,
  KeyRound,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import { formatBytes } from '@/lib/format';
import type { PublicAiKey } from '@/lib/gemini-key-pool.server';
import {
  formatDateTime,
  getInitials,
  type AdminOverviewData,
  type AdminSection,
  type AdminUserRow,
  type SystemHealthData,
} from './admin-types';

interface AdminOverviewTabProps {
  overview: AdminOverviewData | null;
  health: SystemHealthData | null;
  aiKeys: PublicAiKey[];
  allUsers: AdminUserRow[];
  learners: AdminUserRow[];
  admins: AdminUserRow[];
  onSelectSection: (section: AdminSection) => void;
  onOpenCreateModal: () => void;
  onEditUser: (user: AdminUserRow) => void;
  onOpenUserData: (userId: string) => void;
}

export function AdminOverviewTab({
  overview,
  health,
  aiKeys,
  allUsers,
  learners,
  admins,
  onSelectSection,
  onOpenCreateModal,
  onEditUser,
  onOpenUserData,
}: AdminOverviewTabProps) {
  return (
    <div className="space-y-6">
      {/* Top 4 Calm Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: 'Học viên hoạt động',
            value: overview
              ? `${learners.filter((u) => !u.disabled).length}/${learners.length}`
              : '—',
            sub: `${admins.length} Quản trị · ${overview?.totals.totalUsers ?? 0} tổng tài khoản`,
            icon: Users,
            onClick: () => onSelectSection('users'),
          },
          {
            label: 'Khóa Cô My sẵn sàng',
            value: `${health?.ai.healthyKeys ?? health?.ai.enabledKeys ?? aiKeys.filter((k) => k.enabled).length}/${health?.ai.totalKeys ?? aiKeys.length}`,
            sub: health?.ai.serverGeminiConfigured
              ? 'Đang tự động xoay vòng'
              : 'Chưa có khóa hoạt động',
            icon: KeyRound,
            onClick: () => onSelectSection('ai_keys'),
          },
          {
            label: 'Kho đề & Bài đã học',
            value: health ? `${health.catalog.totalExams} đề` : '—',
            sub: overview
              ? `${overview.totals.totalWords.toLocaleString('vi-VN')} từ đã lưu · ${overview.totals.totalExams} lượt thi`
              : 'Đang tải...',
            icon: GraduationCap,
            onClick: () => onSelectSection('database'),
          },
          {
            label: 'Dung lượng dữ liệu',
            value: overview ? formatBytes(overview.totals.totalBytes) : '—',
            sub:
              overview?.storageMode === 'cloudflare_d1'
                ? 'Đồng bộ đám mây'
                : 'Lưu trữ trên máy',
            icon: Database,
            onClick: () => onSelectSection('telemetry'),
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="rounded-2xl border p-4 sm:p-5 text-left transition-all hover:shadow-sm cursor-pointer"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                  {card.label}
                </span>
                <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              </div>
              <div className="font-serif-display text-2xl sm:text-[28px] font-bold tabular-nums leading-tight">
                {card.value}
              </div>
              <div className="text-[11px] mt-1.5 truncate" style={{ color: 'var(--text3)' }}>
                {card.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Clean Service Status & Quick Actions Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Status Overview (3 clean human-readable checks) */}
        <div
          className="lg:col-span-7 rounded-2xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-serif-display font-semibold text-base">
              Trạng thái vận hành
            </h2>
            <span
              data-testid="admin-storage-badge"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor:
                  overview?.storageMode === 'cloudflare_d1'
                    ? 'var(--green-soft)'
                    : 'var(--bg2)',
                color:
                  overview?.storageMode === 'cloudflare_d1'
                    ? 'var(--green-text)'
                    : 'var(--text2)',
              }}
            >
              {overview?.storageMode === 'cloudflare_d1' ? (
                <>
                  <Cloud className="w-3 h-3" /> Đám mây (Cloudflare D1)
                </>
              ) : (
                <>
                  <HardDrive className="w-3 h-3" /> Máy cục bộ (Local DB)
                </>
              )}
            </span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {[
              {
                title: 'Lưu trữ dữ liệu học viên',
                ok:
                  health?.storageMode === 'cloudflare_d1'
                    ? Boolean(health.d1Status.reachable)
                    : Boolean(health),
                status:
                  health?.storageMode === 'cloudflare_d1'
                    ? health.d1Status.detail
                    : 'Đang lưu trữ ổn định',
              },
              {
                title: 'Hệ thống Gia sư Cô My',
                ok: Boolean(health?.ai.serverGeminiConfigured),
                status:
                  health?.ai.totalKeys && health.ai.totalKeys > 0
                    ? `${health.ai.healthyKeys ?? health.ai.enabledKeys}/${health.ai.totalKeys} khóa sẵn sàng phục vụ`
                    : health?.ai.serverGeminiConfigured
                      ? 'Đang hoạt động bình thường'
                      : 'Chưa gắn khóa dùng chung',
              },
              {
                title: 'Kho đề thi & Đáp án',
                ok: Boolean(health && health.catalog.latexExams === health.catalog.totalExams),
                status: health
                  ? `Bản kho đề v${health.catalog.version} · ${health.catalog.keyedExams}/${health.catalog.totalExams} đề có đáp án`
                  : 'Đang kiểm tra...',
              },
            ].map((row) => (
              <div
                key={row.title}
                className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium">{row.title}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                    {row.status}
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
                  style={{
                    backgroundColor: row.ok ? 'var(--green-soft)' : 'var(--amber-soft)',
                    color: row.ok ? 'var(--green-text)' : 'var(--amber-text)',
                  }}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {row.ok ? 'Ổn định' : 'Cần xem'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Operations */}
        <div
          className="lg:col-span-5 rounded-2xl border p-5 space-y-3"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display font-semibold text-base">Thao tác nhanh</h2>
            <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
              {formatDateTime(health?.checkedAt || null)}
            </span>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-between gap-2 cursor-pointer hover:opacity-92"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Cấp tài khoản học viên mới
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('ai_keys')}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer hover:bg-black/[0.02]"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Quản lý khóa Gemini dùng chung
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('database')}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer hover:bg-black/[0.02]"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <span className="inline-flex items-center gap-2">
                <Database className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Sao lưu &amp; xuất dữ liệu JSON
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Learner Snapshot Table */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 className="font-serif-display font-semibold text-base">Danh sách học viên gần đây</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Theo dõi tiến độ học và mở nhanh thông tin hoặc dữ liệu của từng bạn
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('users')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center cursor-pointer hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Xem tất cả ({allUsers.length}) →
          </button>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {learners.map((u) => (
            <div
              key={u.id}
              data-testid={`admin-user-row-${u.username}`}
              className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {getInitials(u.displayName)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm">{u.displayName}</span>
                    <span className="text-xs" style={{ color: 'var(--text3)' }}>
                      @{u.username}
                    </span>
                    {u.disabled && (
                      <span
                        className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red-text)' }}
                      >
                        Đang khóa
                      </span>
                    )}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                    {u.stats.wordsCount} từ vựng · {u.stats.examsCount} đề đã nộp · Chuỗi{' '}
                    {u.stats.streakCount} ngày · Đăng nhập: {formatDateTime(u.lastLoginAt)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onEditUser(u)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-black/[0.02]"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Sửa
                </button>
                <button
                  type="button"
                  onClick={() => onOpenUserData(u.id)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-black/[0.02]"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <Database className="w-3.5 h-3.5" />
                  Dữ liệu
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
