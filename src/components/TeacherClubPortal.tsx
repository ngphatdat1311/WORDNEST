'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  GraduationCap,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import { AI_GENERATED_EXAM_SPECS } from '@/lib/ai-generated-exams-meta';
import { PENDING_CHAT_CLASS_ID_STORAGE_KEY } from '@/lib/chat-types';
import { buildSafeCsv } from '@/lib/csv-safe';
import type { PublicAuthUser } from '@/lib/auth/auth-types';
import type { TeacherClassroom } from '@/lib/teacher-portal-db.server';
import { PageHeader, PageTabs } from '@/components/ui';
import { Modal } from '@/components/ui/Modal';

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
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);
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

  // Assignment inline edit & delete confirmation state
  const [editingAsgId, setEditingAsgId] = useState<string | null>(null);
  const [editingAsgTitle, setEditingAsgTitle] = useState('');
  const [editingAsgDueAt, setEditingAsgDueAt] = useState('');
  const [editingAsgAntiTab, setEditingAsgAntiTab] = useState(false);
  const [confirmDeleteAsgId, setConfirmDeleteAsgId] = useState<string | null>(null);

  // Roster search & filter state
  const [rosterQuery, setRosterQuery] = useState('');
  const [rosterFilter, setRosterFilter] = useState<'all' | 'at_risk'>('all');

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
    try {
      const res = await fetch('/api/teacher/classes', { cache: 'no-store' });
      if (!res.ok) {
        setNotice({ tone: 'err', text: 'Không thể tải danh sách lớp học lúc này. Vui lòng thử lại.' });
        return;
      }
      const data = (await res.json()) as { classes?: TeacherClassroom[] };
      const list = data.classes || [];
      setClasses(list);
      setSelectedClassId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || ''));
    } catch {
      setNotice({ tone: 'err', text: 'Mất kết nối máy chủ khi tải danh sách lớp học.' });
    }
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
  const activeMembers = useMemo(
    () => (activeClass?.members || []).filter((m) => m.status === 'active'),
    [activeClass]
  );
  const atRiskCount = useMemo(
    () => activeMembers.filter((m) => m.streakDays === 0).length,
    [activeMembers]
  );
  const avgPredictedToeic = useMemo(() => {
    if (activeMembers.length === 0) return null;
    const sum = activeMembers.reduce((acc, m) => acc + (m.predictedToeicScore || 0), 0);
    return Math.round(sum / activeMembers.length);
  }, [activeMembers]);
  const weeklyCompletionPct = useMemo(() => {
    const totalAssignments = activeClass?.assignments.length || 0;
    if (activeMembers.length === 0 || totalAssignments === 0) return null;
    const totalPossible = activeMembers.length * totalAssignments;
    const totalDone = activeMembers.reduce(
      (acc, m) => acc + Math.min(m.weeklyAssignmentsDone || 0, totalAssignments),
      0
    );
    return Math.round((totalDone / totalPossible) * 100);
  }, [activeMembers, activeClass?.assignments.length]);

  const filteredMembers = useMemo(() => {
    const q = rosterQuery.trim().toLowerCase();
    return activeMembers.filter((m) => {
      if (rosterFilter === 'at_risk' && m.streakDays !== 0) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.studentCode.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [activeMembers, rosterQuery, rosterFilter]);

  const reallocFromMember = useMemo(
    () => activeMembers.find((m) => m.id === reallocFromId) || null,
    [activeMembers, reallocFromId]
  );

  const topLeaderboardMembers = useMemo(() => {
    return [...activeMembers]
      .sort(
        (a, b) =>
          (b.predictedToeicScore || 0) - (a.predictedToeicScore || 0) ||
          (b.streakDays || 0) - (a.streakDays || 0) ||
          (b.weeklyAssignmentsDone || 0) - (a.weeklyAssignmentsDone || 0) ||
          (b.weeklyFsrsCards || 0) - (a.weeklyFsrsCards || 0)
      )
      .slice(0, 10);
  }, [activeMembers]);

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

  const handleStartEditAssignment = (asg: TeacherClassroom['assignments'][number]) => {
    setEditingAsgId(asg.id);
    setEditingAsgTitle(asg.title);
    setEditingAsgDueAt(asg.dueAt);
    setEditingAsgAntiTab(Boolean(asg.antiTabSwitch));
    setConfirmDeleteAsgId(null);
  };

  const handleSaveEditAssignment = async (assignmentId: string) => {
    if (!activeClass) return;
    if (!editingAsgTitle.trim()) {
      setNotice({ text: 'Tiêu đề bài tập không được để trống.', tone: 'err' });
      return;
    }
    if (!editingAsgDueAt.trim()) {
      setNotice({ text: 'Vui lòng chọn hạn nộp hợp lệ.', tone: 'err' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/teacher/classes/${activeClass.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_assignment',
          assignmentId,
          title: editingAsgTitle.trim(),
          dueDate: editingAsgDueAt.trim(),
          dueAt: editingAsgDueAt.trim(),
          antiTabSwitch: editingAsgAntiTab,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ text: data.error || 'Không thể cập nhật bài tập.', tone: 'err' });
        return;
      }
      setEditingAsgId(null);
      await loadClasses();
      setNotice({ text: `Đã cập nhật bài tập (hạn mới: ${editingAsgDueAt.trim()}).`, tone: 'ok' });
    } catch {
      setNotice({ text: 'Mất kết nối máy chủ khi cập nhật bài tập.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    if (!activeClass) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/teacher/classes/${activeClass.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_assignment',
          assignmentId,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ text: data.error || 'Không thể xóa bài tập.', tone: 'err' });
        return;
      }
      setConfirmDeleteAsgId(null);
      if (editingAsgId === assignmentId) setEditingAsgId(null);
      await loadClasses();
      setNotice({ text: 'Đã xóa bài tập khỏi danh sách lớp.', tone: 'ok' });
    } catch {
      setNotice({ text: 'Mất kết nối máy chủ khi xóa bài tập.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportClubCertificatePng = () => {
    if (!activeClass) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setNotice({ text: 'Trình duyệt không hỗ trợ vẽ Thẻ Chứng Nhận (.png).', tone: 'err' });
      return;
    }

    const clubDisplay = (activeClass.clubName || activeClass.name).trim();
    const topMembers = topLeaderboardMembers.slice(0, 5);
    const maxStreak = activeMembers.reduce((max, m) => Math.max(max, m.streakDays || 0), 0);

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
    bgGrad.addColorStop(0, '#133C38');
    bgGrad.addColorStop(0.55, '#1B524C');
    bgGrad.addColorStop(1, '#2B4C3F');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 630);

    // Subtle decorative geometric accent circles
    ctx.fillStyle = 'rgba(245, 224, 181, 0.08)';
    ctx.beginPath();
    ctx.arc(1080, 90, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(120, 560, 170, 0, Math.PI * 2);
    ctx.fill();

    // Outer & inner certificate frame
    ctx.strokeStyle = 'rgba(232, 200, 134, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, 1148, 578);
    ctx.strokeStyle = 'rgba(232, 200, 134, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(38, 38, 1124, 554);

    // Top badge
    ctx.fillStyle = 'rgba(232, 200, 134, 0.18)';
    ctx.fillRect(68, 62, 340, 36);
    ctx.fillStyle = '#F5DCA4';
    ctx.font = '700 15px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText('WORDNEST · CHỨNG NHẬN THÀNH TÍCH CLB', 84, 86);

    // Club / School Name
    ctx.fillStyle = '#FFFDF7';
    ctx.font = '800 40px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    const titleText = clubDisplay.length > 42 ? `${clubDisplay.slice(0, 41)}…` : clubDisplay;
    ctx.fillText(titleText, 68, 152);

    // Subtitle
    ctx.fillStyle = '#D2E4DF';
    ctx.font = '500 20px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText(
      `Lớp: ${activeClass.name}  ·  Mã lớp: ${activeClass.joinCode}  ·  GV/BCN: ${activeClass.ownerName}`,
      68,
      190
    );

    // 3 KPI Summary boxes
    const kpis = [
      { label: 'SĨ SỐ ĐANG HỌC', value: `${activeMembers.length}/${activeClass.seatLimit} HV` },
      { label: 'TOEIC DỰ BÁO TB', value: avgPredictedToeic !== null ? `${avgPredictedToeic}/990` : '—' },
      {
        label: 'HOÀN THÀNH / STREAK MAX',
        value: `${weeklyCompletionPct !== null ? `${weeklyCompletionPct}%` : '—'} · 🔥 ${maxStreak} ngày`,
      },
    ];
    kpis.forEach((kpi, idx) => {
      const x = 68 + idx * 362;
      const y = 220;
      ctx.fillStyle = 'rgba(255, 253, 247, 0.10)';
      ctx.fillRect(x, y, 342, 92);
      ctx.strokeStyle = 'rgba(232, 200, 134, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, y, 342, 92);
      ctx.fillStyle = '#F5DCA4';
      ctx.font = '700 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      ctx.fillText(kpi.label, x + 20, y + 32);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 28px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      ctx.fillText(kpi.value, x + 20, y + 70);
    });

    // Top Leaderboard Honors
    ctx.fillStyle = '#F5DCA4';
    ctx.font = '700 16px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText('VINH DANH TOP HỌC VIÊN DẪN ĐẦU LỚP', 68, 354);

    if (topMembers.length === 0) {
      ctx.fillStyle = '#D2E4DF';
      ctx.font = '500 18px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      ctx.fillText('Sẵn sàng ghi nhận bảng vàng thành tích của lớp ngay khi học viên tham gia.', 68, 404);
    } else {
      topMembers.forEach((m, idx) => {
        const y = 374 + idx * 38;
        ctx.fillStyle = idx === 0 ? 'rgba(245, 220, 164, 0.18)' : 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(68, y, 1064, 32);
        ctx.fillStyle = idx === 0 ? '#F5DCA4' : '#E5EFEA';
        ctx.font = '700 16px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
        ctx.fillText(`#${idx + 1}`, 86, y + 22);
        ctx.fillStyle = '#FFFFFF';
        const displayName = m.displayName.length > 34 ? `${m.displayName.slice(0, 33)}…` : m.displayName;
        ctx.fillText(`${displayName} (${m.studentCode})`, 140, y + 22);
        ctx.fillStyle = '#F5DCA4';
        ctx.font = '700 16px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(`${m.predictedToeicScore}/990 TOEIC`, 770, y + 22);
        ctx.fillStyle = '#A7F3D0';
        ctx.fillText(`🔥 ${m.streakDays} ngày`, 980, y + 22);
      });
    }

    // Footer
    const todayLabel = new Date().toLocaleDateString('vi-VN');
    ctx.fillStyle = 'rgba(210, 228, 223, 0.85)';
    ctx.font = '500 14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText(`Xuất ngày ${todayLabel} · Hệ thống Luyện thi TOEIC Thực Chiến WordNest (wordnest.io.vn)`, 68, 578);

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    const safeSlug = (activeClass.joinCode || 'club').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    a.download = `wordnest-chung-nhan-clb-${safeSlug}.png`;
    a.click();
    setNotice({
      tone: 'ok',
      text: `Đã xuất Thẻ Chứng Nhận CLB "${clubDisplay}" (1200×630 .png) sẵn sàng đăng Facebook/Zalo!`,
    });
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

  const triggerCsvDownload = (csvContent: string, filename: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsvTemplate = () => {
    const templateCsv = buildSafeCsv(
      ['email', 'mssv', 'ho_ten'],
      [
        ['nguyenvanan@sv.edu.vn', '2024001', 'Nguyễn Văn An'],
        ['tranthibinh@sv.edu.vn', '2024002', 'Trần Thị Bình'],
      ]
    );
    triggerCsvDownload(templateCsv, 'wordnest-mau-danh-sach-lop.csv');
    setNotice({
      tone: 'ok',
      text: 'Đã tải file mẫu CSV (email, mssv, ho_ten). Bạn chỉ cần điền danh sách lớp rồi chọn tải lên!',
    });
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNotice({ tone: 'err', text: 'File CSV vượt quá 2MB. Vui lòng tách nhỏ danh sách lớp.' });
      return;
    }
    try {
      const raw = await file.text();
      const cleaned = raw.replace(/^\uFEFF/, '').trim();
      if (!cleaned) {
        setNotice({ tone: 'err', text: 'File CSV đang trống, chưa có dòng học viên nào.' });
        return;
      }
      setCsvText(cleaned);
      const lineCount = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
      setNotice({
        tone: 'ok',
        text: `Đã nạp file "${file.name}" (${lineCount} dòng) vào khung nhập. Kiểm tra nhanh rồi bấm "Nhập lớp & Cấp tài khoản ngay".`,
      });
    } catch {
      setNotice({ tone: 'err', text: 'Không đọc được nội dung file CSV. Vui lòng kiểm tra định dạng UTF-8.' });
    }
  };

  const handleExportProgressCsv = () => {
    if (!activeClass || filteredMembers.length === 0) {
      setNotice({ tone: 'err', text: 'Chưa có học viên nào trong bảng hiện tại để xuất báo cáo.' });
      return;
    }
    const totalAssignments = activeClass.assignments.length;
    const csvContent = buildSafeCsv(
      [
        'Họ tên',
        'MSSV',
        'Email',
        'Điểm TOEIC dự báo (/990)',
        'Thẻ FSRS tuần',
        'Bài tập đã hoàn thành',
        'Tổng bài tập giao',
        'Chuỗi ngày học (Streak)',
        'Trạng thái',
      ],
      filteredMembers.map((m) => [
        m.displayName,
        m.studentCode,
        m.email,
        m.predictedToeicScore,
        m.weeklyFsrsCards,
        m.weeklyAssignmentsDone,
        totalAssignments,
        m.streakDays,
        m.streakDays === 0 ? 'Cảnh báo rớt streak' : 'Giữ nhịp tốt',
      ])
    );
    triggerCsvDownload(csvContent, `wordnest-tien-do-lop-${activeClass.joinCode || 'class'}.csv`);
    setNotice({
      tone: 'ok',
      text: `Đã xuất báo cáo tiến độ lớp (${filteredMembers.length} học viên) định dạng .csv an toàn!`,
    });
  };

  const handleExportAccountsCsv = () => {
    if (provisionedAccounts.length === 0) return;
    // Security (TCH-001 / CWE-1236): Neutralize spreadsheet formula prefixes & apply RFC-4180 quoting
    const csvContent = buildSafeCsv(
      ['Email', 'MSSV', 'Ten dang nhap', 'Mat khau tam'],
      provisionedAccounts.map((a) => [a.email, a.studentCode, a.username, a.tempPassword])
    );
    triggerCsvDownload(csvContent, `wordnest-tai-khoan-lop-${activeClass?.joinCode || 'class'}.csv`);
  };

  return (
    <div
      data-zone="analytics"
      data-testid="teacher-club-portal"
      className="min-h-dvh w-full"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Top Bar */}
      <PageHeader
        bottomBorder
        eyebrow={
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <Link
              href="/?app=1"
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border hover:opacity-80 transition-opacity"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--text2)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Về phòng học
            </Link>
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              Cổng Giáo Viên &amp; CLB
            </span>
          </div>
        }
        title="Quản lý Lớp học TOEIC & Câu lạc bộ"
        actions={
          user ? (
            <div
              className="px-3.5 py-2 rounded-xl border text-xs flex items-center gap-2"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <GraduationCap className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <span>
                <strong>{user.displayName}</strong> ·{' '}
                <span className="font-semibold" style={{ color: 'var(--text2)' }}>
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
          ) : undefined
        }
      />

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
              Tài khoản mang quyền <strong>Giáo viên</strong> hoặc <strong>Chủ nhiệm CLB</strong> sẽ mở khóa trọn bộ công cụ: tạo mã lớp 6 ký tự, nhập CSV hàng loạt không tốn OTP, giao bài tập tuần chống rời tab, bảng theo dõi 4 cột + cảnh báo rớt streak, và thu hồi/chuyển ghế linh hoạt.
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
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
          {/* Left sidebar: Create + Select Class */}
          <aside className="space-y-4">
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
                  max={user?.role === 'admin' ? 500 : 100}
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
                        onClick={() => {
                          setSelectedClassId(cls.id);
                          setProvisionedAccounts([]);
                        }}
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
          <main className="min-w-0 space-y-4">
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
                      href="/?app=1"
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

                {/* 4-Metric Class KPI Summary Strip */}
                <div
                  data-testid="teacher-kpi-strip"
                  className="grid grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <div
                    className="rounded-2xl border p-3.5 space-y-1"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                      <span>Ghế đã dùng</span>
                      <Users className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                    </div>
                    <div className="text-lg font-bold tabular-nums">
                      {activeMembers.length}
                      <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                        /{activeClass.seatLimit}
                      </span>
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      {activeClass.seatLimit > 0
                        ? `${Math.min(100, Math.round((activeMembers.length / activeClass.seatLimit) * 100))}% công suất`
                        : 'Đang mở lớp'}
                    </div>
                  </div>

                  <div
                    className="rounded-2xl border p-3.5 space-y-1"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                      <span>TOEIC dự báo TB</span>
                      <Award className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                    </div>
                    <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                      {avgPredictedToeic !== null ? `${avgPredictedToeic}` : '—'}
                      {avgPredictedToeic !== null && (
                        <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                          /990
                        </span>
                      )}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      {activeMembers.length > 0 ? `Trung bình ${activeMembers.length} HV` : 'Chưa có dữ liệu'}
                    </div>
                  </div>

                  <div
                    className="rounded-2xl border p-3.5 space-y-1"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                      <span>Hoàn thành tuần</span>
                      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                    </div>
                    <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--green-text)' }}>
                      {weeklyCompletionPct !== null ? `${weeklyCompletionPct}%` : '—'}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      {activeClass.assignments.length > 0
                        ? `${activeClass.assignments.length} bài tập đang giao`
                        : 'Chưa giao bài tuần'}
                    </div>
                  </div>

                  <div
                    className="rounded-2xl border p-3.5 space-y-1"
                    style={{
                      backgroundColor: atRiskCount > 0 ? 'var(--red-soft)' : 'var(--green-soft)',
                      borderColor: atRiskCount > 0 ? 'var(--red-border)' : 'var(--green-border)',
                    }}
                  >
                    <div
                      className="flex items-center justify-between text-[11px] font-medium"
                      style={{ color: atRiskCount > 0 ? 'var(--red-text)' : 'var(--green-text)' }}
                    >
                      <span>Nguy cơ rớt streak</span>
                      <AlertTriangle className="w-3.5 h-3.5" />
                    </div>
                    <div
                      className="text-lg font-bold tabular-nums"
                      style={{ color: atRiskCount > 0 ? 'var(--red-text)' : 'var(--green-text)' }}
                    >
                      {atRiskCount} HV
                    </div>
                    <div
                      className="text-[11px]"
                      style={{ color: atRiskCount > 0 ? 'var(--red-text)' : 'var(--green-text)' }}
                    >
                      {atRiskCount > 0 ? 'Cần nhắc ôn bài hôm nay' : 'Cả lớp giữ nhịp tốt'}
                    </div>
                  </div>
                </div>

                {/* Tab switcher (Shared PageTabs primitive) */}
                <PageTabs
                  ariaLabel="Phân khu quản lý lớp học"
                  mobileLayout="scroll"
                  activeId={tab}
                  onSelect={(id) => setTab(id)}
                  tabs={[
                    {
                      id: 'roster',
                      label: 'Theo dõi 4 cột',
                      shortLabel: 'Thành viên',
                      badge: String(activeMembers.length),
                      icon: Users,
                      testId: 'teacher-tab-roster',
                    },
                    {
                      id: 'csv',
                      label: 'Nhập CSV lớp (0đ OTP)',
                      shortLabel: 'Nhập CSV',
                      icon: FileSpreadsheet,
                      testId: 'teacher-tab-csv',
                    },
                    {
                      id: 'assignments',
                      label: 'Bài tập tuần',
                      shortLabel: 'Bài tập',
                      badge: String(activeClass.assignments.length),
                      icon: CalendarClock,
                      testId: 'teacher-tab-assignments',
                    },
                  ]}
                />

                {/* TAB 1: 4-Column Monitoring Table + Search/Filter + Mobile Cards */}
                {tab === 'roster' && (
                  <div
                    data-testid="teacher-roster-table"
                    className="rounded-2xl border overflow-hidden"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    {/* Roster Search & Quick Filter Bar */}
                    <div
                      className="p-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
                    >
                      <div className="relative flex-1 min-w-0">
                        <Search
                          className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          style={{ color: 'var(--text3)' }}
                        />
                        <input
                          type="search"
                          data-testid="teacher-roster-search"
                          value={rosterQuery}
                          onChange={(e) => setRosterQuery(e.target.value)}
                          placeholder="Tìm theo họ tên, MSSV hoặc email..."
                          aria-label="Tìm học viên trong lớp"
                          className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid="teacher-filter-all"
                          onClick={() => setRosterFilter('all')}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors"
                          style={{
                            backgroundColor: rosterFilter === 'all' ? 'var(--accent)' : 'var(--card)',
                            borderColor: rosterFilter === 'all' ? 'var(--accent)' : 'var(--border)',
                            color: rosterFilter === 'all' ? '#fff' : 'var(--text2)',
                          }}
                        >
                          Tất cả ({activeMembers.length})
                        </button>
                        <button
                          type="button"
                          data-testid="teacher-filter-at-risk"
                          onClick={() => setRosterFilter('at_risk')}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          style={{
                            backgroundColor:
                              rosterFilter === 'at_risk' ? 'var(--red)' : 'var(--card)',
                            borderColor:
                              rosterFilter === 'at_risk' ? 'var(--red)' : 'var(--border)',
                            color:
                              rosterFilter === 'at_risk'
                                ? '#fff'
                                : atRiskCount > 0
                                  ? 'var(--red-text)'
                                  : 'var(--text2)',
                          }}
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Nguy cơ rớt streak ({atRiskCount})
                        </button>
                        <button
                          type="button"
                          data-testid="teacher-export-progress-csv"
                          disabled={filteredMembers.length === 0}
                          onClick={handleExportProgressCsv}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                          title="Tải bảng tiến độ lớp dạng .csv để gửi Ban Chủ Nhiệm CLB hoặc Khoa"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                          <span>Xuất Báo Cáo Tiến Độ Lớp (.csv)</span>
                        </button>
                      </div>
                    </div>

                    {/* Mobile / Tablet Card View (< md) */}
                    <div className="md:hidden divide-y" style={{ borderColor: 'var(--border)' }}>
                      {filteredMembers.length === 0 ? (
                        <div className="py-8 px-4 text-center text-xs" style={{ color: 'var(--text3)' }}>
                          {activeMembers.length === 0 ? (
                            <>
                              Chưa có học viên nào. Chuyển sang tab <strong>Nhập CSV lớp</strong> hoặc gửi mã{' '}
                              <strong>{activeClass.joinCode}</strong> cho lớp!
                            </>
                          ) : (
                            'Không tìm thấy học viên phù hợp với bộ lọc hiện tại.'
                          )}
                        </div>
                      ) : (
                        filteredMembers.map((m) => {
                          const isRisk = m.streakDays === 0;
                          return (
                            <div key={m.id} className="p-4 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-sm font-bold truncate">{m.displayName}</div>
                                  <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                                    {m.studentCode} · {m.email}
                                  </div>
                                  {m.reallocatedFrom && (
                                    <div
                                      className="text-[10.5px] font-semibold mt-0.5"
                                      style={{ color: 'var(--green-text)' }}
                                    >
                                      Chuyển ghế từ: {m.reallocatedFrom}
                                    </div>
                                  )}
                                </div>
                                {isRisk ? (
                                  <span
                                    className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                                    style={{
                                      backgroundColor: 'var(--red-soft)',
                                      color: 'var(--red-text)',
                                    }}
                                  >
                                    Rớt streak
                                  </span>
                                ) : (
                                  <span
                                    className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                                    style={{
                                      backgroundColor: 'var(--green-soft)',
                                      color: 'var(--green-text)',
                                    }}
                                  >
                                    🔥 {m.streakDays} ngày
                                  </span>
                                )}
                              </div>
                              <div className="grid grid-cols-3 gap-2 text-xs">
                                <div
                                  className="rounded-xl border px-2.5 py-1.5"
                                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                                >
                                  <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                                    TOEIC dự báo
                                  </div>
                                  <div className="font-mono font-bold">{m.predictedToeicScore}/990</div>
                                </div>
                                <div
                                  className="rounded-xl border px-2.5 py-1.5"
                                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                                >
                                  <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                                    FSRS tuần
                                  </div>
                                  <div className="font-mono font-semibold">{m.weeklyFsrsCards} thẻ</div>
                                </div>
                                <div
                                  className="rounded-xl border px-2.5 py-1.5"
                                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                                >
                                  <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                                    Bài tập
                                  </div>
                                  <div className="font-semibold">
                                    {m.weeklyAssignmentsDone}/{activeClass.assignments.length} bài
                                  </div>
                                </div>
                              </div>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => setReallocFromId(m.id)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80"
                                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                  Chuyển ghế
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Desktop Table View (>= md) */}
                    <div className="hidden md:block overflow-x-auto">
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
                          {filteredMembers.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 px-4 text-center" style={{ color: 'var(--text3)' }}>
                                {activeMembers.length === 0 ? (
                                  <>
                                    Chưa có học viên nào. Chuyển sang tab <strong>Nhập CSV lớp</strong> hoặc gửi mã{' '}
                                    <strong>{activeClass.joinCode}</strong> cho lớp!
                                  </>
                                ) : (
                                  'Không tìm thấy học viên phù hợp với bộ lọc hiện tại.'
                                )}
                              </td>
                            </tr>
                          ) : (
                            filteredMembers.map((m) => {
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
                                      className="min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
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

                    {/* Class Leaderboard (Top 10) + Club Certificate PNG Export */}
                    <div
                      data-testid="teacher-class-leaderboard"
                      className="p-4 sm:p-5 border-t space-y-3"
                      style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <Trophy className="w-4 h-4 shrink-0" style={{ color: 'var(--amber-text)' }} />
                          <div>
                            <h3 className="text-sm font-bold">Bảng Xếp Hạng Lớp (Top 10)</h3>
                            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                              Xếp hạng theo điểm TOEIC dự báo &amp; chuỗi ngày học đều đặn
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid="btn-export-club-certificate"
                          onClick={handleExportClubCertificatePng}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <Award className="w-3.5 h-3.5 shrink-0" />
                          <span>Xuất Thẻ Chứng Nhận CLB (.png)</span>
                        </button>
                      </div>

                      {topLeaderboardMembers.length === 0 ? (
                        <p className="text-xs py-2" style={{ color: 'var(--text3)' }}>
                          Chưa có học viên hoạt động trong lớp để xếp hạng.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {topLeaderboardMembers.map((m, idx) => (
                            <div
                              key={m.id}
                              className="px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs"
                              style={{
                                backgroundColor: idx < 3 ? 'var(--card)' : 'var(--bg)',
                                borderColor: idx === 0 ? 'var(--amber-border)' : 'var(--border)',
                              }}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-bold shrink-0"
                                  style={{
                                    backgroundColor:
                                      idx === 0
                                        ? 'var(--amber-soft)'
                                        : idx < 3
                                          ? 'var(--accent-soft)'
                                          : 'var(--surface-subtle)',
                                    color:
                                      idx === 0
                                        ? 'var(--amber-text)'
                                        : idx < 3
                                          ? 'var(--accent-text)'
                                          : 'var(--text3)',
                                  }}
                                >
                                  #{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-bold truncate">{m.displayName}</div>
                                  <div className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                                    {m.studentCode}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono font-bold" style={{ color: 'var(--accent-text)' }}>
                                  {m.predictedToeicScore}/990
                                </span>
                                <span
                                  className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                                  style={{
                                    backgroundColor: m.streakDays > 0 ? 'var(--green-soft)' : 'var(--red-soft)',
                                    color: m.streakDays > 0 ? 'var(--green-text)' : 'var(--red-text)',
                                  }}
                                >
                                  🔥 {m.streakDays}d
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: Bulk CSV Import (0 OTP quota used) */}
                {tab === 'csv' && (
                  <div
                    data-testid="teacher-csv-panel"
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold">Nhập danh sách lớp CSV (Email + MSSV + Họ tên)</h3>
                        <p className="text-xs" style={{ color: 'var(--text2)' }}>
                          Hệ thống tạo sẵn tài khoản học viên và kích hoạt ngay ghế CLB mà <strong>không tốn lượt gửi email OTP</strong>.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid="btn-download-csv-template"
                          onClick={handleDownloadCsvTemplate}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text)' }}
                        >
                          <Download className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                          <span>Tải file mẫu CSV</span>
                        </button>
                        <button
                          type="button"
                          data-testid="btn-upload-csv-file"
                          onClick={() => csvFileInputRef.current?.click()}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                          style={{
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Chọn file .csv từ máy</span>
                        </button>
                        <input
                          ref={csvFileInputRef}
                          type="file"
                          accept=".csv,text/csv,.txt"
                          onChange={handleCsvFileUpload}
                          className="hidden"
                          aria-label="Chọn file CSV danh sách lớp từ máy"
                        />
                      </div>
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
                        activeClass.assignments.map((a) => {
                          const isEditing = editingAsgId === a.id;
                          const isConfirmingDelete = confirmDeleteAsgId === a.id;
                          return (
                            <div
                              key={a.id}
                              data-testid={`teacher-assignment-card-${a.id}`}
                              className="p-3 rounded-xl border space-y-2.5 text-xs"
                              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                            >
                              {isEditing ? (
                                <div className="space-y-2.5">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      data-testid={`input-edit-assignment-title-${a.id}`}
                                      value={editingAsgTitle}
                                      onChange={(e) => setEditingAsgTitle(e.target.value)}
                                      placeholder="Tiêu đề bài tập"
                                      className="px-2.5 py-1.5 rounded-lg border text-xs"
                                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                                    />
                                    <input
                                      type="date"
                                      data-testid={`input-edit-assignment-due-${a.id}`}
                                      value={editingAsgDueAt}
                                      onChange={(e) => setEditingAsgDueAt(e.target.value)}
                                      className="px-2.5 py-1.5 rounded-lg border text-xs"
                                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                                    />
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={editingAsgAntiTab}
                                        onChange={(e) => setEditingAsgAntiTab(e.target.checked)}
                                      />
                                      <span>Chống rời tab</span>
                                    </label>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setEditingAsgId(null)}
                                        className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                                      >
                                        Hủy
                                      </button>
                                      <button
                                        type="button"
                                        data-testid={`btn-save-assignment-${a.id}`}
                                        disabled={busy}
                                        onClick={() => handleSaveEditAssignment(a.id)}
                                        className="px-3 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                                        style={{ backgroundColor: 'var(--accent)' }}
                                      >
                                        Lưu thay đổi
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold">{a.title}</div>
                                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                                      {a.targetLabel} · Hạn: {a.dueAt}
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                                    <button
                                      type="button"
                                      data-testid={`btn-edit-assignment-${a.id}`}
                                      disabled={busy}
                                      onClick={() => handleStartEditAssignment(a)}
                                      className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-80 disabled:opacity-50"
                                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                                    >
                                      <Pencil className="w-3 h-3" />
                                      Sửa hạn
                                    </button>
                                    {isConfirmingDelete ? (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          data-testid={`btn-confirm-delete-assignment-${a.id}`}
                                          disabled={busy}
                                          onClick={() => handleDeleteAssignment(a.id)}
                                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                                          style={{ backgroundColor: 'var(--red)' }}
                                        >
                                          Xác nhận xóa
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteAsgId(null)}
                                          className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                                          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                                        >
                                          Hủy
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        data-testid={`btn-delete-assignment-${a.id}`}
                                        disabled={busy}
                                        onClick={() => {
                                          setConfirmDeleteAsgId(a.id);
                                          setEditingAsgId(null);
                                        }}
                                        className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-80 disabled:opacity-50"
                                        style={{
                                          backgroundColor: 'var(--red-soft)',
                                          borderColor: 'var(--red-border)',
                                          color: 'var(--red-text)',
                                        }}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        Xóa
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      )}

      {/* Portal Modal for Seat Reallocation — never hidden off-screen below long roster tables */}
      <Modal
        open={Boolean(reallocFromId && reallocFromMember)}
        onClose={() => setReallocFromId(null)}
        title="Thu hồi & Chuyển ghế học viên"
        subtitle="Ghế CLB sẽ được thu hồi khỏi thành viên cũ và cấp ngay cho học viên mới."
        size="md"
        zone="analytics"
      >
        {reallocFromMember && (
          <form
            onSubmit={handleReallocateSeat}
            data-testid="seat-reallocation-form"
            className="space-y-4"
          >
            <div
              data-testid="seat-reallocation-source-card"
              className="rounded-xl border p-3.5 text-xs space-y-1"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderColor: 'var(--amber-border)',
                color: 'var(--text)',
              }}
            >
              <div className="font-bold" style={{ color: 'var(--amber-text)' }}>
                Đang thu hồi ghế của học viên:
              </div>
              <div className="font-semibold text-sm">
                {reallocFromMember.displayName} ({reallocFromMember.studentCode})
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                {reallocFromMember.email}
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                  Họ tên học viên mới
                </span>
                <input
                  type="text"
                  required
                  placeholder="VD: Lê Minh Khôi"
                  value={reallocName}
                  onChange={(e) => setReallocName(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                  Email học viên mới
                </span>
                <input
                  type="email"
                  required
                  placeholder="VD: leminhkhoi@sv.edu.vn"
                  value={reallocEmail}
                  onChange={(e) => setReallocEmail(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                  Mã số sinh viên / Mã học viên mới
                </span>
                <input
                  type="text"
                  required
                  placeholder="VD: 2024099"
                  value={reallocMssv}
                  onChange={(e) => setReallocMssv(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReallocFromId(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                Hủy
              </button>
              <button
                type="submit"
                data-testid="btn-confirm-reallocate"
                disabled={busy}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-55"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {busy ? 'Đang xử lý...' : 'Xác nhận thu hồi & chuyển ghế'}
              </button>
            </div>
          </form>
        )}
      </Modal>
      </div>
    </div>
  );
}
