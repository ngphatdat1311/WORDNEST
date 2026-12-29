'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CalendarClock,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  GraduationCap,
  MessageCircle,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AI_GENERATED_EXAM_SPECS } from '@/lib/ai-generated-exams-meta';
import { PENDING_CHAT_CLASS_ID_STORAGE_KEY } from '@/lib/chat-types';
import type { PublicAuthUser } from '@/lib/auth/auth-types';
import type { TeacherClassroom } from '@/lib/teacher-portal-db.server';

const DEFAULT_ASSIGNABLE_EXAMS = AI_GENERATED_EXAM_SPECS.map((spec) => ({
  id: spec.id,
  label: spec.badge ? `${spec.title} · ${spec.badge}` : spec.title,
}));

export function TeacherClubPortal() {
  const [user, setUser] = useState<PublicAuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<TeacherClassroom[]>([]);
  const [assignableExams, setAssignableExams] = useState<Array<{ id: string; label: string }>>(
    DEFAULT_ASSIGNABLE_EXAMS
  );
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [tab, setTab] = useState<'roster' | 'csv' | 'assignments'>('roster');
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Create class form
  const [newClassName, setNewClassName] = useState('');
  const [newClubName, setNewClubName] = useState('');
  const [newSeatLimit, setNewSeatLimit] = useState(30);

  // CSV import form
  const [csvText, setCsvText] = useState(
    'Email,MSSV,Họ tên\nnguyenvanan@sv.edu.vn,2024001,Nguyễn Văn An\ntranthibinh@sv.edu.vn,2024002,Trần Thị Bình'
  );
  const [provisionedAccounts, setProvisionedAccounts] = useState<
    Array<{ email: string; studentCode: string; username: string; tempPassword: string }>
  >([]);

  // Assignment form
  const [asgTitle, setAsgTitle] = useState('Bài tập Tuần 1 · Đề TOEIC 450–550 Reading');
  const [asgExamId, setAsgExamId] = useState('toeic-ai-450-t1-rc');
  const [asgDueAt, setAsgDueAt] = useState(
    () => new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [asgAntiTab, setAsgAntiTab] = useState(true);

  // Seat reallocation modal state
  const [reallocFromId, setReallocFromId] = useState<string | null>(null);
  const [reallocName, setReallocName] = useState('');
  const [reallocEmail, setReallocEmail] = useState('');
  const [reallocMssv, setReallocMssv] = useState('');

  // Learner join-by-code state
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinMssvInput, setJoinMssvInput] = useState('');

  const canManage =
    user?.role === 'admin' || user?.role === 'teacher' || user?.role === 'club_leader';

  const loadClasses = useCallback(async () => {
    const res = await fetch('/api/teacher/classes', { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as { classes?: TeacherClassroom[] };
    const list = data.classes || [];
    setClasses(list);
    setSelectedClassId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || ''));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { user?: PublicAuthUser };
          if (active && data.user) {
            setUser(data.user);
            if (
              data.user.role === 'admin' ||
              data.user.role === 'teacher' ||
              data.user.role === 'club_leader'
            ) {
              await loadClasses();
              // Dynamically populate assignable exams across all WordNest tracks (TOEIC + future IELTS/S&W)
              try {
                const catRes = await fetch('/api/exam-catalog', { cache: 'no-store' });
                if (catRes.ok && active) {
                  const catData = (await catRes.json()) as {
                    exams?: Array<{ id?: string; title?: string; badge?: string }>;
                    otaExams?: Array<{ id?: string; title?: string; badge?: string }>;
                  };
                  const merged = new Map<string, { id: string; label: string }>(
                    DEFAULT_ASSIGNABLE_EXAMS.map((ex) => [ex.id, ex])
                  );
                  for (const ex of [...(catData.exams || []), ...(catData.otaExams || [])]) {
                    if (ex?.id && ex?.title) {
                      merged.set(ex.id, {
                        id: ex.id,
                        label: ex.badge ? `${ex.title} · ${ex.badge}` : ex.title,
                      });
                    }
                  }
                  if (merged.size > 0) {
                    setAssignableExams(Array.from(merged.values()));
                  }
                }
              } catch {
                // Keep DEFAULT_ASSIGNABLE_EXAMS fallback
              }
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadClasses]);

  const activeClass = classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  const activeMembers = (activeClass?.members || []).filter((m) => m.status === 'active');
  const atRiskCount = activeMembers.filter((m) => m.streakDays === 0).length;

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) {
      setNotice({ text: 'Vui lòng nhập tên lớp học hoặc tên nhóm CLB.', tone: 'err' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/teacher/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: newClassName.trim(),
          clubName: newClubName.trim() || newClassName.trim(),
          seatLimit: newSeatLimit,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        classroom?: TeacherClassroom;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.classroom) {
        setNotice({ text: data.error || 'Không thể tạo lớp mới.', tone: 'err' });
        return;
      }
      setNewClassName('');
      setNewClubName('');
      await loadClasses();
      setSelectedClassId(data.classroom.id);
      setNotice({
        text: `Đã tạo lớp "${data.classroom.name}" — Mã tham gia 6 ký tự: ${data.classroom.joinCode}`,
        tone: 'ok',
      });
    } catch {
      setNotice({ text: 'Không thể kết nối máy chủ để tạo lớp mới. Vui lòng kiểm tra mạng và thử lại.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/teacher/classes/${activeClass.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import_csv', csvText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        importedCount?: number;
        provisionedAccounts?: Array<{
          email: string;
          studentCode: string;
          username: string;
          tempPassword: string;
        }>;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setNotice({ text: data.error || 'Lỗi nhập danh sách CSV.', tone: 'err' });
        return;
      }
      setProvisionedAccounts(data.provisionedAccounts || []);
      await loadClasses();
      setNotice({
        text: `Đã nhập ${data.importedCount || 0} sinh viên vào lớp (0 email OTP, cấp sẵn tài khoản dùng ngay)!`,
        tone: 'ok',
      });
    } catch {
      setNotice({ text: 'Mất kết nối máy chủ khi nhập danh sách lớp. Vui lòng thử lại.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !asgTitle.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const selectedExamLabel =
        assignableExams.find((ex) => ex.id === asgExamId)?.label || asgExamId;
      const res = await fetch(`/api/teacher/classes/${activeClass.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_assignment',
          title: asgTitle.trim(),
          examId: asgExamId,
          targetLabel: selectedExamLabel,
          dueAt: asgDueAt,
          antiTabSwitch: asgAntiTab,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ text: data.error || 'Không thể giao bài tập.', tone: 'err' });
        return;
      }
      await loadClasses();
      setNotice({
        text: `Đã giao bài "${asgTitle.trim()}" (Hạn: ${asgDueAt}${asgAntiTab ? ' · Bật chống rời tab' : ''}).`,
        tone: 'ok',
      });
    } catch {
      setNotice({ text: 'Mất kết nối máy chủ khi giao bài tập. Vui lòng thử lại.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleReallocateSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !reallocFromId) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/teacher/classes/${activeClass.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reallocate_seat',
          fromMemberId: reallocFromId,
          newDisplayName: reallocName.trim(),
          newEmail: reallocEmail.trim(),
          newStudentCode: reallocMssv.trim() || 'SVNEW',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ text: data.error || 'Không thể chuyển ghế.', tone: 'err' });
        return;
      }
      setReallocFromId(null);
      setReallocName('');
      setReallocEmail('');
      setReallocMssv('');
      await loadClasses();
      setNotice({ text: 'Đã thu hồi ghế cũ và cấp sang học viên mới thành công!', tone: 'ok' });
    } catch {
      setNotice({ text: 'Mất kết nối máy chủ khi chuyển ghế học viên. Vui lòng thử lại.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleLearnerJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/teacher/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          joinCode: joinCodeInput.trim().toUpperCase(),
          studentCode: joinMssvInput.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        classroom?: { name: string; joinCode: string };
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setNotice({ text: data.error || 'Không thể tham gia lớp.', tone: 'err' });
        return;
      }
      setJoinCodeInput('');
      setNotice({
        text: `Bạn đã tham gia lớp "${data.classroom?.name}" (${data.classroom?.joinCode}) thành công!`,
        tone: 'ok',
      });
    } catch {
      setNotice({ text: 'Mất kết nối máy chủ khi tham gia lớp. Vui lòng thử lại.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportAccountsCsv = () => {
    if (provisionedAccounts.length === 0) return;
    const lines = [
      'Email,MSSV,Ten dang nhap,Mat khau tam',
      ...provisionedAccounts.map((a) =>
        [a.email, a.studentCode, a.username, a.tempPassword].join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-tai-khoan-lop-${activeClass?.joinCode || 'class'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      data-testid="teacher-club-portal"
      className="min-h-dvh px-4 sm:px-6 py-6 sm:py-8 max-w-6xl mx-auto space-y-6"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/?app=1"
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border hover:opacity-80"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--text2)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Về phòng học
            </Link>
            <span
              className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              Cổng Giáo Viên &amp; CLB
            </span>
          </div>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight">
            Quản lý Lớp học TOEIC &amp; Câu lạc bộ
          </h1>
        </div>
        {user && (
          <div
            className="px-3.5 py-2 rounded-xl border text-xs flex items-center gap-2"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <GraduationCap className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            <span>
              <strong>{user.displayName}</strong> · Vai trò:{' '}
              <span className="font-semibold">
                {user.role === 'admin'
                  ? 'Quản trị viên'
                  : user.role === 'teacher'
                    ? 'Giáo viên'
                    : user.role === 'club_leader'
                      ? 'Chủ nhiệm CLB'
                      : 'Học viên'}
              </span>
            </span>
          </div>
        )}
      </header>

      {notice && (
        <div
          data-testid="teacher-portal-notice"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2"
          style={{
            backgroundColor:
              notice.tone === 'ok' ? 'rgba(22,163,74,0.1)' : 'rgba(220,38,38,0.1)',
            borderColor:
              notice.tone === 'ok' ? 'rgba(22,163,74,0.35)' : 'rgba(220,38,38,0.35)',
            color: notice.tone === 'ok' ? 'var(--green-text)' : 'var(--red-text)',
          }}
        >
          {notice.tone === 'ok' ? (
            <ShieldCheck className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border p-8 text-center text-sm" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          Đang tải Cổng Giáo viên &amp; CLB...
        </div>
      ) : !canManage ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form
            onSubmit={handleLearnerJoinClass}
            className="rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h2 className="text-base font-bold">Tham gia Lớp học / CLB bằng Mã 6 ký tự</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              Nhập mã lớp do Giảng viên hoặc Ban Chủ Nhiệm CLB cung cấp (VD: <code>BK69A1</code>) để đồng bộ bài tập tuần và bảng tiến độ lớp.
            </p>
            <div className="space-y-2.5">
              <input
                type="text"
                maxLength={6}
                placeholder="Mã lớp 6 ký tự (VD: BK69A1)"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono uppercase"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
              <input
                type="text"
                placeholder="Mã số sinh viên / Mã học viên (không bắt buộc)"
                value={joinMssvInput}
                onChange={(e) => setJoinMssvInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
            </div>
            <button
              type="submit"
              disabled={busy || !user}
              className="w-full py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {user ? 'Tham gia lớp ngay' : 'Đăng nhập tài khoản WordNest để tham gia'}
            </button>
          </form>

          <div
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h2 className="text-base font-bold">Dành cho Giảng viên &amp; Ban Chủ Nhiệm CLB</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              Tài khoản mang quyền <strong>Giáo viên (teacher)</strong> hoặc <strong>Chủ nhiệm CLB (club_leader)</strong> sẽ mở khóa trọn bộ công cụ: tạo mã lớp 6 ký tự, nhập CSV hàng loạt không tốn OTP, giao bài tập tuần chống rời tab, bảng theo dõi 4 cột + cảnh báo rớt streak, và thu hồi/chuyển ghế linh hoạt.
            </p>
            <Link
              href="/bang-gia"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Xem biểu giá Lớp Học &amp; CLB →
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left sidebar: Create + Select Class */}
          <aside className="lg:col-span-4 space-y-4">
            <form
              onSubmit={handleCreateClass}
              data-testid="teacher-create-class-form"
              className="rounded-2xl border p-4 space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Plus className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Tạo Lớp học / CLB mới
              </div>
              <input
                type="text"
                data-testid="input-class-name"
                placeholder="Tên lớp (VD: TOEIC K69 · Nhóm Tối T3-T5)"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
              <input
                type="text"
                data-testid="input-club-name"
                placeholder="Tên CLB / Trường (in lên Thẻ Chứng Nhận)"
                value={newClubName}
                onChange={(e) => setNewClubName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--text2)' }}>Số ghế cấp phép:</span>
                <input
                  type="number"
                  min={3}
                  max={500}
                  value={newSeatLimit}
                  onChange={(e) => setNewSeatLimit(Number(e.target.value) || 20)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border text-xs text-right font-mono"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </div>
              <button
                type="submit"
                data-testid="btn-create-class"
                disabled={busy}
                className="w-full py-2 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Tạo lớp &amp; Sinh mã 6 ký tự
              </button>
            </form>

            <div
              className="rounded-2xl border p-4 space-y-2.5"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                Danh sách lớp đang quản lý ({classes.length})
              </div>
              {classes.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text3)' }}>
                  Chưa có lớp nào. Tạo lớp đầu tiên ở khung trên để nhận mã 6 ký tự!
                </p>
              ) : (
                <div className="space-y-2">
                  {classes.map((cls) => {
                    const active = cls.members.filter((m) => m.status === 'active').length;
                    const isSel = cls.id === activeClass?.id;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => setSelectedClassId(cls.id)}
                        className="w-full text-left p-3 rounded-xl border transition-all cursor-pointer"
                        style={{
                          backgroundColor: isSel ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: isSel ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">{cls.name}</span>
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-black/5">
                            {cls.joinCode}
                          </span>
                        </div>
                        <div className="text-[11px] mt-1 flex items-center justify-between" style={{ color: 'var(--text3)' }}>
                          <span className="truncate">{cls.clubName}</span>
                          <span>
                            {active}/{cls.seatLimit} ghế
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          {/* Main panel */}
          <main className="lg:col-span-8 space-y-4">
            {!activeClass ? (
              <div
                className="rounded-2xl border p-8 text-center space-y-2"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <Users className="w-8 h-8 mx-auto opacity-60" />
                <p className="text-sm font-semibold">Chọn hoặc tạo một lớp học để bắt đầu quản lý</p>
                <p className="text-xs" style={{ color: 'var(--text3)' }}>
                  Hỗ trợ nhập CSV hàng loạt không tốn OTP, giao bài chống rời tab và thu hồi/chuyển ghế 1 chạm.
                </p>
              </div>
            ) : (
              <>
                {/* Active Class Header + 6-char Join Code */}
                <div
                  className="rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold">{activeClass.name}</h2>
                    <p className="text-xs" style={{ color: 'var(--text2)' }}>
                      Đơn vị: <strong>{activeClass.clubName}</strong> · Sĩ số:{' '}
                      <strong>
                        {activeMembers.length}/{activeClass.seatLimit} ghế
                      </strong>
                      {atRiskCount > 0 && (
                        <span
                          className="ml-2 inline-flex items-center gap-1 font-bold"
                          style={{ color: 'var(--red-text)' }}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {atRiskCount} HV có nguy cơ rớt streak
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href="/"
                      data-testid="btn-teacher-open-class-chat"
                      onClick={() => {
                        if (typeof window !== 'undefined') {
                          try {
                            window.sessionStorage.setItem(
                              PENDING_CHAT_CLASS_ID_STORAGE_KEY,
                              activeClass.id
                            );
                          } catch {
                            // ignore
                          }
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--border2)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Mở Chat lớp</span>
                    </Link>
                    <div
                      data-testid="teacher-class-join-code"
                      className="px-3 py-1.5 rounded-xl border font-mono text-sm font-bold tracking-widest"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      {activeClass.joinCode}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeClass.joinCode);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 1800);
                      }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedCode ? 'Đã chép' : 'Chép mã lớp'}
                    </button>
                  </div>
                </div>

                {/* Tab switcher */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'roster' as const, label: `Theo dõi 4 cột (${activeMembers.length})`, icon: Users },
                    { id: 'csv' as const, label: 'Nhập CSV lớp (0đ OTP)', icon: FileSpreadsheet },
                    { id: 'assignments' as const, label: `Bài tập tuần (${activeClass.assignments.length})`, icon: CalendarClock },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`teacher-tab-${item.id}`}
                        onClick={() => setTab(item.id)}
                        className="px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          color: active ? '#fff' : 'var(--text2)',
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* TAB 1: 4-Column Monitoring Table + Seat Reallocation */}
                {tab === 'roster' && (
                  <div
                    data-testid="teacher-roster-table"
                    className="rounded-2xl border overflow-hidden"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr
                            className="border-b text-[11px] uppercase tracking-wider"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                          >
                            <th className="py-3 px-4">Họ tên / MSSV</th>
                            <th className="py-3 px-3">Điểm dự báo 7 Part</th>
                            <th className="py-3 px-3">Thẻ FSRS tuần</th>
                            <th className="py-3 px-3">Bài tập &amp; Streak</th>
                            <th className="py-3 px-3 text-right">Quản trị ghế</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeMembers.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 px-4 text-center" style={{ color: 'var(--text3)' }}>
                                Chưa có học viên nào. Chuyển sang tab <strong>Nhập CSV lớp</strong> hoặc gửi mã <strong>{activeClass.joinCode}</strong> cho lớp!
                              </td>
                            </tr>
                          ) : (
                            activeMembers.map((m) => {
                              const isRisk = m.streakDays === 0;
                              return (
                                <tr
                                  key={m.id}
                                  className="border-b last:border-b-0"
                                  style={{ borderColor: 'var(--border)' }}
                                >
                                  <td className="py-3 px-4">
                                    <div className="font-bold">{m.displayName}</div>
                                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                                      {m.studentCode} · {m.email}
                                    </div>
                                    {m.reallocatedFrom && (
                                      <div
                                        className="text-[10px] font-semibold mt-0.5"
                                        style={{ color: 'var(--green-text)' }}
                                      >
                                        Chuyển ghế từ: {m.reallocatedFrom}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3 px-3 font-mono font-bold">
                                    {m.predictedToeicScore}/990
                                  </td>
                                  <td className="py-3 px-3 font-mono">{m.weeklyFsrsCards} thẻ</td>
                                  <td className="py-3 px-3">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span>
                                        {m.weeklyAssignmentsDone}/{activeClass.assignments.length} bài
                                      </span>
                                      {isRisk ? (
                                        <span
                                          data-testid="streak-risk-badge"
                                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                                          style={{
                                            backgroundColor: 'var(--red-soft)',
                                            color: 'var(--red-text)',
                                          }}
                                        >
                                          Cảnh báo rớt streak
                                        </span>
                                      ) : (
                                        <span
                                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                                          style={{
                                            backgroundColor: 'var(--green-soft)',
                                            color: 'var(--green-text)',
                                          }}
                                        >
                                          🔥 {m.streakDays} ngày
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-3 px-3 text-right">
                                    <button
                                      type="button"
                                      data-testid={`btn-reallocate-seat-${m.studentCode}`}
                                      onClick={() => setReallocFromId(m.id)}
                                      className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                                    >
                                      <ArrowLeftRight className="w-3 h-3" />
                                      Chuyển ghế
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {reallocFromId && (
                      <form
                        onSubmit={handleReallocateSeat}
                        data-testid="seat-reallocation-form"
                        className="p-4 border-t space-y-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>Thu hồi ghế thành viên cũ &amp; Cấp sang học viên mới (Seat Reallocation)</span>
                          <button
                            type="button"
                            onClick={() => setReallocFromId(null)}
                            className="underline cursor-pointer"
                            style={{ color: 'var(--text3)' }}
                          >
                            Hủy
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            required
                            placeholder="Họ tên HV mới"
                            value={reallocName}
                            onChange={(e) => setReallocName(e.target.value)}
                            className="px-3 py-2 rounded-xl border text-xs"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                          <input
                            type="email"
                            required
                            placeholder="Email HV mới"
                            value={reallocEmail}
                            onChange={(e) => setReallocEmail(e.target.value)}
                            className="px-3 py-2 rounded-xl border text-xs"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                          <input
                            type="text"
                            required
                            placeholder="MSSV mới"
                            value={reallocMssv}
                            onChange={(e) => setReallocMssv(e.target.value)}
                            className="px-3 py-2 rounded-xl border text-xs"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                        </div>
                        <button
                          type="submit"
                          data-testid="btn-confirm-reallocate"
                          disabled={busy}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          Xác nhận thu hồi &amp; chuyển ghế
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* TAB 2: Bulk CSV Import (0 OTP quota used) */}
                {tab === 'csv' && (
                  <div
                    data-testid="teacher-csv-panel"
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold">Nhập danh sách lớp CSV (Email + MSSV + Họ tên)</h3>
                      <p className="text-xs" style={{ color: 'var(--text2)' }}>
                        Hệ thống tạo sẵn tài khoản học viên và kích hoạt ngay ghế CLB mà <strong>không tốn lượt gửi email OTP</strong>.
                      </p>
                    </div>
                    <form onSubmit={handleImportCsv} className="space-y-3">
                      <textarea
                        rows={5}
                        data-testid="teacher-csv-textarea"
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        className="w-full p-3 rounded-xl border font-mono text-xs"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          data-testid="btn-import-csv-submit"
                          disabled={busy}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          Nhập lớp &amp; Cấp tài khoản ngay
                        </button>
                        {provisionedAccounts.length > 0 && (
                          <button
                            type="button"
                            onClick={handleExportAccountsCsv}
                            className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                          >
                            <Download className="w-3.5 h-3.5" />
                            Tải file mật khẩu tạm ({provisionedAccounts.length} HV)
                          </button>
                        )}
                      </div>
                    </form>
                    {provisionedAccounts.length > 0 && (
                      <div className="rounded-xl border p-3 text-xs space-y-1" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                        <div className="font-bold" style={{ color: 'var(--green-text)' }}>Tài khoản vừa tạo cho lớp:</div>
                        {provisionedAccounts.map((a) => (
                          <div key={a.username} className="font-mono text-[11px]">
                            {a.studentCode} · {a.email} → user: <strong>{a.username}</strong> · pass: <strong>{a.tempPassword}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: Weekly Assignments + Anti-Tab-Switch */}
                {tab === 'assignments' && (
                  <div
                    data-testid="teacher-assignments-panel"
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <form onSubmit={handleCreateAssignment} className="space-y-3">
                      <h3 className="text-sm font-bold">Giao bài tập tuần cho lớp</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          data-testid="input-assignment-title"
                          value={asgTitle}
                          onChange={(e) => setAsgTitle(e.target.value)}
                          placeholder="Tiêu đề bài tập tuần"
                          className="px-3 py-2 rounded-xl border text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                        <select
                          value={asgExamId}
                          onChange={(e) => setAsgExamId(e.target.value)}
                          className="px-3 py-2 rounded-xl border text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          {assignableExams.map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-xs">
                          <span>Hạn nộp:</span>
                          <input
                            type="date"
                            value={asgDueAt}
                            onChange={(e) => setAsgDueAt(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border text-xs"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                          />
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            data-testid="checkbox-anti-tab-switch"
                            checked={asgAntiTab}
                            onChange={(e) => setAsgAntiTab(e.target.checked)}
                          />
                          <ShieldAlert className="w-3.5 h-3.5" style={{ color: 'var(--amber-text)' }} />
                          Bật chống rời tab (Anti-Tab-Switch)
                        </label>
                      </div>
                      <button
                        type="submit"
                        data-testid="btn-create-assignment"
                        disabled={busy}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        Giao bài cho cả lớp
                      </button>
                    </form>

                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                      {activeClass.assignments.length === 0 ? (
                        <p className="text-xs" style={{ color: 'var(--text3)' }}>
                          Chưa có bài tập nào được giao.
                        </p>
                      ) : (
                        activeClass.assignments.map((a) => (
                          <div
                            key={a.id}
                            className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                          >
                            <div>
                              <div className="font-bold">{a.title}</div>
                              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                                {a.targetLabel} · Hạn: {a.dueAt}
                              </div>
                            </div>
                            {a.antiTabSwitch && (
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                                style={{
                                  backgroundColor: 'var(--amber-soft)',
                                  color: 'var(--amber-text)',
                                }}
                              >
                                Chống rời tab BẬT
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
