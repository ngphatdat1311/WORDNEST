'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Flame,
  Headphones,
  Loader2,
  Rocket,
  RotateCcw,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Target,
  Trophy,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  pullFromSupabase,
  pushToSupabase,
  signInWithEmail,
  signOutFromSupabase,
  signUpWithEmail,
  syncTwoWayWithSupabase,
} from '@/lib/cloud-sync';
import { markSkipNextAutoSync, runSerializedCloudSync } from '@/lib/sync-coordinator';
import { addDaysToDateKey, getEffectiveStreakCount, localDateKey } from '@/lib/srs';
import { speakEnglish } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import { ProtectedVaultCard } from './ProtectedVaultCard';
import { WordType } from '@/types/wordnest';

const POS_LABELS: Record<WordType, string> = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adj: 'Tính từ',
  adv: 'Trạng từ',
  phrase: 'Cụm từ',
  other: 'Khác',
};

export function ProgressView() {
  const words = useWordNestStore((s) => s.words);
  const streak = useWordNestStore((s) => s.streak);
  const dailyGoal = useWordNestStore((s) => s.dailyGoal);
  const setDailyGoal = useWordNestStore((s) => s.setDailyGoal);
  const quizStats = useWordNestStore((s) => s.quizStats);
  const airCombatStats = useWordNestStore((s) => s.airCombatStats);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const cloudSync = useWordNestStore((s) => s.cloudSync);
  const updateCloudSync = useWordNestStore((s) => s.updateCloudSync);
  const bulkUpdateWords = useWordNestStore((s) => s.bulkUpdateWords);
  const exportBackup = useWordNestStore((s) => s.exportBackup);
  const importBackup = useWordNestStore((s) => s.importBackup);
  const resetLearningProgress = useWordNestStore((s) => s.resetLearningProgress);
  const showToast = useWordNestStore((s) => s.showToast);

  const [syncing, setSyncing] = useState<'two-way' | 'push' | 'pull' | 'auth' | null>(null);
  const [authEmail, setAuthEmail] = useState(cloudSync.userEmail || '');
  const [authPassword, setAuthPassword] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmPullOverwrite, setConfirmPullOverwrite] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiStatus, setGeminiStatus] = useState<'idle' | 'ok' | 'fallback'>('idle');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
    };
  }, []);

  const masteredCount = useMemo(() => words.filter((w) => w.mastery >= 3).length, [words]);
  const missingPhoneticWords = useMemo(
    () => words.filter((w) => !w.phonetic || !w.phonetic.trim()),
    [words]
  );

  const totalDictationSentences = useMemo(
    () =>
      Object.values(dictationProgress).reduce(
        (sum, p) => sum + p.completedSegmentIds.length,
        0
      ),
    [dictationProgress]
  );

  // Difficult words: seen >= 2 times with low mastery (< 2)
  const difficultWords = useMemo(
    () =>
      words
        .filter((w) => !w.suspended && (w.seen || 0) >= 2 && w.mastery < 2)
        .sort((a, b) => (b.seen - b.known) - (a.seen - a.known))
        .slice(0, 6),
    [words]
  );

  const levelStats = useMemo(() => {
    const counts = { easy: 0, medium: 0, hard: 0 };
    words.forEach((w) => {
      counts[w.level] = (counts[w.level] || 0) + 1;
    });
    return counts;
  }, [words]);

  const posStats = useMemo(() => {
    const counts: Record<WordType, number> = {
      noun: 0,
      verb: 0,
      adj: 0,
      adv: 0,
      phrase: 0,
      other: 0,
    };
    words.forEach((w) => {
      counts[w.type] = (counts[w.type] || 0) + 1;
    });
    return counts;
  }, [words]);

  const todayKey = localDateKey();
  const todayCount = streak.history[todayKey] || 0;
  const goalPct = Math.min(100, Math.round((todayCount / Math.max(1, dailyGoal)) * 100));

  // Effective streak: show 0 if user missed >1 day without freeze shield protecting yesterday
  const effectiveStreakCount = useMemo(
    () => getEffectiveStreakCount(streak, todayKey),
    [streak, todayKey]
  );

  // Last 20 weeks heatmap aligned cleanly to Mon (row 0) .. Sun (row 6), highlighting frozenDates
  const heatmapDays = useMemo(() => {
    const frozenSet = new Set(streak.frozenDates || []);
    const now = new Date();
    // JS getDay(): Sun=0, Mon=1..Sat=6 -> convert to Mon=0..Sun=6
    const todayDow = (now.getDay() + 6) % 7;
    const totalDays = 19 * 7 + (todayDow + 1);
    const days: Array<{ key: string; count: number; frozen: boolean }> = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const k = addDaysToDateKey(todayKey, -i);
      days.push({ key: k, count: streak.history[k] || 0, frozen: frozenSet.has(k) });
    }
    return days;
  }, [streak.history, streak.frozenDates, todayKey]);

  const handleBatchAutoPhonetic = async () => {
    if (!missingPhoneticWords.length || batchProgress) return;
    batchAbortRef.current?.abort();
    const controller = new AbortController();
    batchAbortRef.current = controller;

    const targets = missingPhoneticWords.slice(0, 25); // cap batch to stay respectful to DictionaryAPI
    setBatchProgress({ done: 0, total: targets.length });
    const collectedPatches: Array<{ id: string; patch: { phonetic: string; type: WordType } }> = [];

    try {
      for (let i = 0; i < targets.length; i++) {
        if (controller.signal.aborted) break;
        const w = targets[i];
        try {
          const res = await fetch(`/api/lookup?word=${encodeURIComponent(w.word)}`, {
            signal: controller.signal,
          });
          if (res.ok) {
            const data = await res.json();
            if (!controller.signal.aborted && data.phonetic) {
              collectedPatches.push({
                id: w.id,
                patch: {
                  phonetic: data.phonetic,
                  type: w.type === 'other' && data.type ? data.type : w.type,
                },
              });
            }
          }
        } catch (err) {
          if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
            break;
          }
        }
        if (!controller.signal.aborted) {
          setBatchProgress({ done: i + 1, total: targets.length });
        }
      }
      if (collectedPatches.length > 0) {
        // Commit all filled IPA updates in a single Zustand persist instead of 25 separate disk writes
        bulkUpdateWords(collectedPatches);
      }
    } finally {
      const filled = collectedPatches.length;
      if (batchAbortRef.current === controller) {
        batchAbortRef.current = null;
      }
      setBatchProgress(null);
      if (!controller.signal.aborted) {
        showToast(`Đã tự động điền phiên âm IPA cho ${filled}/${targets.length} từ!`, 'success');
      }
    }
  };

  const handleSyncAuthResult = (res: {
    sessionExpired?: boolean;
    refreshedAuth?: Partial<typeof cloudSync>;
  }) => {
    if (res.sessionExpired) {
      updateCloudSync({
        accessToken: '',
        refreshToken: '',
        enabled: false,
        autoSync: false,
      });
      return true;
    }
    if (res.refreshedAuth) {
      updateCloudSync(res.refreshedAuth);
    }
    return false;
  };

  const handleTwoWaySync = async () => {
    setSyncing('two-way');
    try {
      const res = await runSerializedCloudSync(() => {
        const st = useWordNestStore.getState();
        return syncTwoWayWithSupabase(st.cloudSync, st.exportBackup());
      });
      if (handleSyncAuthResult(res)) {
        showToast(res.error || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!', 'error');
        return;
      }
      if (res.ok && res.mergedPayload) {
        markSkipNextAutoSync();
        const imp = importBackup(res.mergedPayload, 'replace');
        updateCloudSync({
          enabled: true,
          lastSyncedAt: res.syncedAt || new Date().toISOString(),
        });
        showToast(
          `Đồng bộ 2 chiều thành công (${imp.imported} từ — đã hợp nhất an toàn 2 thiết bị)!`,
          'success'
        );
      } else {
        showToast(res.error || 'Đồng bộ 2 chiều thất bại', 'error');
      }
    } catch {
      showToast('Đồng bộ 2 chiều thất bại do lỗi mạng', 'error');
    } finally {
      setSyncing(null);
    }
  };

  const handleAccountAuth = async (action: 'login' | 'signup') => {
    if (!authEmail.trim() || authPassword.length < 6) {
      showToast('Nhập Email hợp lệ và mật khẩu tối thiểu 6 ký tự!', 'error');
      return;
    }
    setSyncing('auth');
    try {
      const res =
        action === 'login'
          ? await signInWithEmail(cloudSync, authEmail, authPassword)
          : await signUpWithEmail(cloudSync, authEmail, authPassword);

      if (!res.ok) {
        showToast(res.error || 'Xác thực tài khoản thất bại', 'error');
        return;
      }
      if (res.needsEmailConfirm) {
        showToast('Đã tạo tài khoản! Hãy kiểm tra hộp thư Email để xác nhận trước khi đăng nhập.', 'success');
        return;
      }
      updateCloudSync({
        enabled: true,
        authMode: 'account',
        userEmail: res.email,
        userId: res.userId,
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      setAuthPassword('');
      showToast(`Đăng nhập thành công (${res.email})! Bấm Đồng bộ 2 chiều để gộp dữ liệu.`, 'success');
    } catch {
      showToast('Lỗi kết nối khi xác thực tài khoản', 'error');
    } finally {
      setSyncing(null);
    }
  };

  const handlePushCloud = async () => {
    setSyncing('push');
    try {
      const res = await runSerializedCloudSync(() => {
        const st = useWordNestStore.getState();
        return pushToSupabase(st.cloudSync, st.exportBackup());
      });
      if (handleSyncAuthResult(res)) {
        showToast(res.error || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!', 'error');
        return;
      }
      if (res.ok) {
        updateCloudSync({
          enabled: true,
          lastSyncedAt: res.syncedAt || new Date().toISOString(),
        });
        showToast('Đã đẩy dữ liệu lên Cloud thành công!', 'success');
      } else {
        showToast(res.error || 'Đẩy dữ liệu thất bại', 'error');
      }
    } catch {
      showToast('Đẩy dữ liệu thất bại do lỗi mạng', 'error');
    } finally {
      setSyncing(null);
    }
  };

  const handlePullCloud = async () => {
    setConfirmPullOverwrite(false);
    setSyncing('pull');
    try {
      const res = await runSerializedCloudSync(() => {
        const st = useWordNestStore.getState();
        return pullFromSupabase(st.cloudSync);
      });
      if (handleSyncAuthResult(res)) {
        showToast(res.error || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!', 'error');
        return;
      }
      if (res.ok && res.payload) {
        markSkipNextAutoSync();
        const imp = importBackup(res.payload, 'replace');
        updateCloudSync({
          enabled: true,
          lastSyncedAt: res.updatedAt || new Date().toISOString(),
        });
        showToast(`Đã tải về ${imp.imported} từ từ Cloud!`, 'success');
      } else {
        showToast(res.error || 'Tải dữ liệu thất bại', 'error');
      }
    } catch {
      showToast('Tải dữ liệu thất bại do lỗi mạng', 'error');
    } finally {
      setSyncing(null);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(exportBackup(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-v2-${localDateKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Đã tải xuống file sao lưu JSON!', 'success');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      const isValidBackup =
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        (Array.isArray(parsed.words) ||
          Array.isArray(parsed.folders) ||
          Array.isArray(parsed.customLessons));
      if (!isValidBackup) {
        showToast('File JSON không đúng cấu trúc sao lưu của WordNest!', 'error');
        return;
      }
      const res = importBackup(parsed, 'merge');
      showToast(`Đã gộp ${res.imported} từ từ file backup!`, 'success');
    } catch {
      showToast('File JSON không hợp lệ!', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold">Tiến Độ & Đồng Bộ</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text3)' }}>
          Theo dõi mục tiêu mỗi ngày, từ khó hay sai, thống kê Không Chiến và đồng bộ Cloud tự động.
        </p>
      </div>

      {/* 5 Summary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-warm-card rounded-2xl p-4">
          <BookOpen className="w-4 h-4 mb-2" style={{ color: 'var(--accent-text)' }} />
          <div className="font-serif-display text-2xl font-semibold">{words.length}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            Từ vựng ({masteredCount} thuộc)
          </div>
        </div>
        <div className="bg-warm-card rounded-2xl p-4">
          <Headphones className="w-4 h-4 mb-2" style={{ color: 'var(--green-text)' }} />
          <div className="font-serif-display text-2xl font-semibold">{totalDictationSentences}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            Câu YouTube đã chép
          </div>
        </div>
        <div className="bg-warm-card rounded-2xl p-4">
          <Trophy className="w-4 h-4 mb-2" style={{ color: 'var(--gold)' }} />
          <div className="font-serif-display text-2xl font-semibold">
            {quizStats.totalQuestions
              ? `${Math.round((quizStats.totalCorrect / quizStats.totalQuestions) * 100)}%`
              : '—'}
          </div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            Chính xác Quiz TB
          </div>
        </div>
        <div className="bg-warm-card rounded-2xl p-4">
          <Rocket className="w-4 h-4 mb-2" style={{ color: 'var(--blue-text)' }} />
          <div className="font-serif-display text-2xl font-semibold">{airCombatStats.bestScore}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            Kỷ lục Không Chiến ({airCombatStats.bestWpm} WPM)
          </div>
        </div>
        <div className="bg-warm-card rounded-2xl p-4 col-span-2 lg:col-span-1">
          <Flame className="w-4 h-4 mb-2" style={{ color: 'var(--red-text)' }} />
          <div className="font-serif-display text-2xl font-semibold">{effectiveStreakCount}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            Ngày liên tiếp · 🛡 {streak.freezes ?? 1}
          </div>
        </div>
      </div>

      {/* Daily Goal Setting */}
      <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
            <Target className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Mục tiêu học mỗi ngày ({todayCount} / {dailyGoal} lượt · {goalPct}%)
          </h2>
          <p className="text-xs" style={{ color: 'var(--text3)' }}>
            Mỗi câu YouTube chép xong, thẻ SRS đã ôn hoặc lượt Quiz/Chính tả đều tính vào mục tiêu ngày.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {[10, 15, 25, 40].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setDailyGoal(g)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors"
              style={{
                backgroundColor: dailyGoal === g ? 'var(--accent)' : 'var(--bg)',
                borderColor: dailyGoal === g ? 'var(--accent)' : 'var(--border)',
                color: dailyGoal === g ? '#fff' : 'var(--text2)',
              }}
            >
              {g} lượt
            </button>
          ))}
        </div>
      </div>

      {/* Activity Heatmap */}
      <div className="bg-warm-card rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">Hoạt động 20 tuần gần nhất</h2>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text3)' }}>
            <span>Ít</span>
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--bg3)' }} title="0 lượt" />
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--border2)' }} title="1–2 lượt" />
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--gold)' }} title="3–7 lượt" />
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--accent)' }} title="8+ lượt" />
            <span>Nhiều</span>
            <span className="ml-2 inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--blue)' }} />
              Khiên
            </span>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-start gap-2 min-w-max">
            <div
              className="grid grid-rows-7 gap-1 sm:gap-1.5 text-[10px] leading-none pt-0.5 select-none"
              style={{ color: 'var(--text3)' }}
              aria-hidden="true"
            >
              <span className="h-3.5 sm:h-4 flex items-center">T2</span>
              <span className="h-3.5 sm:h-4" />
              <span className="h-3.5 sm:h-4 flex items-center">T4</span>
              <span className="h-3.5 sm:h-4" />
              <span className="h-3.5 sm:h-4 flex items-center">T6</span>
              <span className="h-3.5 sm:h-4" />
              <span className="h-3.5 sm:h-4 flex items-center">CN</span>
            </div>
            <div
              className="grid grid-flow-col grid-rows-7 gap-1 sm:gap-1.5 w-max"
              role="img"
              aria-label="Biểu đồ nhiệt học tập 20 tuần gần nhất"
            >
              {heatmapDays.map((d) => {
                let bg = 'var(--bg3)';
                if (d.count >= 8) bg = 'var(--accent)';
                else if (d.count >= 3) bg = 'var(--gold)';
                else if (d.count >= 1) bg = 'var(--border2)';
                else if (d.frozen) bg = 'var(--blue)';
                return (
                  <div
                    key={d.key}
                    title={
                      d.frozen && d.count === 0
                        ? `${d.key}: Bảo vệ bằng Khiên Đóng Băng 🛡`
                        : `${d.key}: ${d.count} lượt học`
                    }
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] transition-transform hover:scale-125"
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Breakdown Grid: Level & Part of Speech */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-warm-card rounded-2xl p-5 space-y-3.5">
          <h2 className="font-semibold text-sm">Phân bổ theo độ khó</h2>
          {(
            [
              { key: 'easy', label: 'Dễ (A1–A2)', color: 'var(--green-text)' },
              { key: 'medium', label: 'Trung bình (B1–B2)', color: 'var(--gold)' },
              { key: 'hard', label: 'Khó (C1–C2)', color: 'var(--red-text)' },
            ] as const
          ).map((row) => {
            const val = levelStats[row.key];
            const pct = words.length ? Math.round((val / words.length) * 100) : 0;
            return (
              <div key={row.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span style={{ color: 'var(--text2)' }}>{row.label}</span>
                  <span className="tabular-nums" style={{ color: 'var(--text3)' }}>
                    {val} từ ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-warm-card rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-sm">Phân bổ theo loại từ</h2>
          {(Object.keys(POS_LABELS) as WordType[]).map((pos) => {
            const val = posStats[pos];
            const pct = words.length ? Math.round((val / words.length) * 100) : 0;
            return (
              <div key={pos} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span style={{ color: 'var(--text2)' }}>{POS_LABELS[pos]}</span>
                  <span className="tabular-nums" style={{ color: 'var(--text3)' }}>
                    {val} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Difficult Words (Từ khó cần ôn thêm) */}
      {difficultWords.length > 0 && (
        <div className="bg-warm-card rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" style={{ color: 'var(--red-text)' }} />
            Từ khó cần ôn thêm ({difficultWords.length})
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--bg3)' }}>
            {difficultWords.map((w) => (
              <div
                key={w.id}
                className="py-2.5 flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--bg3)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-serif-display font-semibold text-sm">{w.word}</span>
                    {w.phonetic && (
                      <span className="text-xs italic" style={{ color: 'var(--text3)' }}>
                        {w.phonetic}
                      </span>
                    )}
                  </div>
                  <p className="text-xs truncate" style={{ color: 'var(--text2)' }}>
                    {w.meaning}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
                    Gặp {w.seen} lần
                  </span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(w.word)}
                    aria-label={`Nghe phát âm ${w.word}`}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Batch Auto-Fill Missing Phonetics */}
      <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
            <Wand2 className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Tự động điền phiên âm IPA còn thiếu
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
            {missingPhoneticWords.length > 0
              ? `Hiện có ${missingPhoneticWords.length} từ chưa có phiên âm IPA.`
              : 'Tuyệt vời! Toàn bộ từ vựng trong kho đều đã có phiên âm IPA.'}
          </p>
        </div>
        <button
          type="button"
          disabled={missingPhoneticWords.length === 0 || Boolean(batchProgress)}
          onClick={handleBatchAutoPhonetic}
          className="self-start sm:self-auto px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
          style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          {batchProgress ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Đang tra {batchProgress.done}/{batchProgress.total}...
            </>
          ) : (
            <>
              <Wand2 className="w-3.5 h-3.5" />
              Điền IPA tự động
            </>
          )}
        </button>
      </div>

      {/* Backup / Import WordNest v1 JSON */}
      <div className="bg-warm-card rounded-2xl p-5 space-y-3">
        <h2 className="font-semibold text-sm">Sao lưu & Di chuyển từ WordNest bản cũ (JSON)</h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
          Hỗ trợ nhập trực tiếp file JSON xuất ra từ WordNest Electron cũ (v1.0.x) mà không mất từ vựng, thư mục hay lịch SRS.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Xuất file Backup JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Upload className="w-3.5 h-3.5" />
            Nhập file JSON (v1 / v2)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportJson}
          />
        </div>
      </div>

      {/* Cloud Sync 2.1: Conflict-Free Two-Way Merge + Supabase Auth (Strict RLS) */}
      <div className="bg-warm-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
              <Cloud className="w-4 h-4" style={{ color: 'var(--blue-text)' }} />
              Đồng bộ Cloud 2 chiều thông minh (Supabase)
            </h2>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text3)' }}>
              Tự động hợp nhất từng từ, chuỗi ngày & tiến độ nghe giữa Máy tính ↔ Điện thoại — không bao giờ ghi đè mất tiến độ học offline!
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(cloudSync.autoSync)}
              onChange={(e) =>
                updateCloudSync({
                  autoSync: e.target.checked,
                  enabled: e.target.checked ? true : cloudSync.enabled,
                })
              }
            />
            <span>Tự đồng bộ ngầm</span>
          </label>
        </div>

        {/* Auth Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'account', label: 'Tài khoản Email (RLS bảo mật cao)' },
              { id: 'code', label: 'Mã đồng bộ nhanh (Legacy)' },
            ] as const
          ).map((m) => {
            const active = (cloudSync.authMode || 'account') === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => updateCloudSync({ authMode: m.id })}
                className="px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--blue-soft)' : 'var(--bg)',
                  borderColor: active ? 'var(--blue)' : 'var(--border)',
                  color: active ? 'var(--blue)' : 'var(--text2)',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Supabase Project Connection Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={cloudSync.supabaseUrl}
            onChange={(e) => updateCloudSync({ supabaseUrl: e.target.value })}
            placeholder="Supabase URL (để trống nếu đã cấu hình env)"
            className="rounded-xl px-3 py-2 text-xs border outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          />
          <input
            type="password"
            value={cloudSync.supabaseAnonKey}
            onChange={(e) => updateCloudSync({ supabaseAnonKey: e.target.value })}
            placeholder="Supabase Anon Key"
            className="rounded-xl px-3 py-2 text-xs border outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          />
        </div>

        {(cloudSync.authMode || 'account') === 'account' ? (
          cloudSync.accessToken && cloudSync.userEmail ? (
            <div
              className="rounded-xl px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{ backgroundColor: 'var(--green-soft)', borderColor: 'var(--green-border)' }}
            >
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--green-text)' }}>
                <ShieldCheck className="w-4 h-4" />
                Đã đăng nhập bảo mật RLS: <strong>{cloudSync.userEmail}</strong>
              </span>
              <button
                type="button"
                onClick={async () => {
                  await signOutFromSupabase(cloudSync);
                  updateCloudSync({
                    accessToken: undefined,
                    refreshToken: undefined,
                    userId: undefined,
                    enabled: false,
                    autoSync: false,
                  });
                  showToast('Đã đăng xuất khỏi tài khoản Cloud Sync.', 'default');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--red-text)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
                Đăng xuất
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Email tài khoản..."
                className="rounded-xl px-3 py-2 text-xs border outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Mật khẩu (>= 6 ký tự)"
                className="rounded-xl px-3 py-2 text-xs border outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={syncing !== null}
                  onClick={() => void handleAccountAuth('login')}
                  className="flex-1 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--blue)' }}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  disabled={syncing !== null}
                  onClick={() => void handleAccountAuth('signup')}
                  className="px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50"
                  style={{ borderColor: 'var(--blue)', color: 'var(--blue-text)' }}
                >
                  Đăng ký
                </button>
              </div>
            </div>
          )
        ) : (
          <input
            type="text"
            value={cloudSync.syncCode}
            onChange={(e) => updateCloudSync({ syncCode: e.target.value })}
            placeholder="Mã đồng bộ bí mật (vd: heo-2026)"
            className="w-full rounded-xl px-3 py-2 text-xs border outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing !== null}
            onClick={handleTwoWaySync}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: 'var(--green)' }}
          >
            {syncing === 'two-way' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            Đồng bộ 2 chiều (Hợp nhất an toàn)
          </button>
          <button
            type="button"
            disabled={syncing !== null}
            onClick={handlePushCloud}
            className="px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            style={{ borderColor: 'var(--blue)', color: 'var(--blue-text)' }}
          >
            {syncing === 'push' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
            Chỉ đẩy lên
          </button>
          {confirmPullOverwrite ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmPullOverwrite(false)}
                className="px-2.5 py-2 rounded-xl border text-xs cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={syncing !== null}
                onClick={handlePullCloud}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--red)' }}
              >
                Xác nhận ghi đè máy này
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={syncing !== null}
              onClick={() => setConfirmPullOverwrite(true)}
              className="px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              style={{ borderColor: 'var(--border2)', color: 'var(--text2)' }}
            >
              {syncing === 'pull' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudDownload className="w-3.5 h-3.5" />}
              Chỉ tải về
            </button>
          )}
          {cloudSync.lastSyncedAt && (
            <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Đồng bộ lần cuối: {new Date(cloudSync.lastSyncedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>
      </div>

      {/* Shared Gemini AI Status (Managed centrally by Admin — zero setup for learners) */}
      <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4" style={{ color: 'var(--green)' }} />
            <h2 className="font-semibold text-sm">Trợ lý Gemini AI Dùng Chung</h2>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
            Admin đã kích hoạt sẵn cụm Gemini Pro dùng chung cho toàn bộ tài khoản. Bạn không cần nhập API Key — chỉ cần tập trung học!
          </p>
        </div>
        <button
          type="button"
          disabled={testingGemini}
          onClick={async () => {
            setTestingGemini(true);
            try {
              const res = await fetch('/api/ai-coach', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  mode: 'explain',
                  word: 'resilient',
                  meaning: 'kiên cường',
                  contextSentence: 'She stayed resilient through tough challenges.',
                }),
              });
              const data = (await res.json()) as { provider?: string };
              if (res.ok && data.provider === 'gemini') {
                setGeminiStatus('ok');
                showToast('Trợ lý Gemini AI đang hoạt động mượt mà!', 'success');
              } else {
                setGeminiStatus('fallback');
                showToast('Trợ lý AI đang tạm bận — thử lại sau ít giây nhé.', 'error');
              }
            } catch {
              setGeminiStatus('fallback');
              showToast('Không thể kiểm tra kết nối Gemini lúc này.', 'error');
            } finally {
              setTestingGemini(false);
            }
          }}
          className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
          style={{
            backgroundColor: geminiStatus === 'ok' ? 'var(--green-soft)' : 'var(--bg)',
            borderColor: geminiStatus === 'ok' ? 'var(--green)' : 'var(--border)',
            color: geminiStatus === 'ok' ? 'var(--green)' : 'var(--text)',
          }}
        >
          {testingGemini && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {geminiStatus === 'ok'
            ? 'Gemini AI hoạt động ✓'
            : geminiStatus === 'fallback'
              ? 'Thử lại'
              : 'Kiểm tra AI'}
        </button>
      </div>

      {/* Protected Continuous Local Backup Vault (Password-locked, Gzip + AES-256-GCM) */}
      <ProtectedVaultCard />

      {/* App Auto-Update & Release Notes Checker (Desktop 1-click install + Web changelog viewer) */}
      <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-sm">Cập nhật phiên bản &amp; Tính năng mới</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
            Kiểm tra bản WordNest mới nhất từ GitHub Releases, xem danh sách cập nhật chi tiết và cài đặt 1 chạm — giữ nguyên 100% dữ liệu học.
          </p>
        </div>
        <button
          type="button"
          disabled={checkingUpdate}
          onClick={() => {
            setCheckingUpdate(true);
            window.dispatchEvent(new Event('wordnest:check-updates'));
            setTimeout(() => setCheckingUpdate(false), 1800);
          }}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
          style={{ borderColor: 'var(--green)', color: 'var(--green-text)', backgroundColor: 'var(--green-soft)' }}
        >
          {checkingUpdate ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          Kiểm tra cập nhật
        </button>
      </div>

      {/* Onboarding Wizard Re-launcher */}
      <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-sm">Lộ trình học & Bộ từ vựng khởi đầu</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
            Mở lại hướng dẫn chọn trình độ CEFR, mục tiêu ngày và nạp nhanh bộ từ mẫu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('wordnest:open-onboarding'))}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)', backgroundColor: 'var(--accent-soft)' }}
        >
          Thiết lập lại lộ trình
        </button>
      </div>

      {/* Danger Zone: Reset Progress */}
      <div className="bg-warm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-sm">Đặt lại tiến độ học tập</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
            Chỉ xóa điểm số, chuỗi ngày và lịch SRS — giữ nguyên toàn bộ từ vựng & thư mục.
          </p>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-xl border text-xs cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                resetLearningProgress();
                setConfirmReset(false);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--red)' }}
            >
              Xác nhận đặt lại
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--red)', color: 'var(--red-text)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt lại tiến độ
          </button>
        )}
      </div>
    </div>
  );
}
