'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Gift,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { Button, ButtonLink, getButtonClassName, getButtonStyle } from '@/components/ui';
import { COPYRIGHT_YEAR } from '@/lib/app-config';
import type { PublicAuthUser } from '@/lib/auth/auth-types';
import {
  BILLING_SKUS,
  getPublicCheckoutSkuOptions,
  type BillingSkuId,
} from '@/lib/billing-catalog';
import {
  broadcastEntitlementRefetch,
  buildVerifiedEntitlementSnapshot,
  ENTITLEMENT_DOM_EVENT,
  fetchAuthMeWithRetry,
  isValidVerifiedUserEntitlement,
  shouldApplyIncomingEntitlement,
  startOrderPollingLoop,
  type AuthMeEntitlementSnapshot,
  type EntitlementSyncReason,
} from '@/lib/entitlement-sync';
import { formatVnd } from '@/lib/format';
import { trackProductEvent } from '@/lib/observability.client';
import { trackFunnelEvent } from '@/lib/observability-funnel';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';

const CLUB_PLAN = PLAN_ENTITLEMENTS.club;

export type CheckoutSkuOption = BillingSkuId;

interface BillingCheckoutModalProps {
  open: boolean;
  initialSku?: CheckoutSkuOption;
  initialTab?: 'vietqr' | 'club';
  onClose: () => void;
  onActivated?: () => void;
}

const SKU_OPTIONS = getPublicCheckoutSkuOptions();

const VIETQR_BANK_NAMES: Record<string, string> = {
  '970422': 'MB Bank (Quân Đội)',
  '970436': 'Vietcombank',
  '970415': 'VietinBank',
  '970418': 'BIDV',
  '970407': 'Techcombank',
  '970416': 'ACB',
  '970432': 'VPBank',
  '970423': 'TPBank',
  '970403': 'Sacombank',
  '970405': 'Agribank',
  '970448': 'OCB',
  '970437': 'HDBank',
  '970441': 'VIB',
  '970443': 'SHB',
  '970426': 'MSB',
};

function formatBankDisplayName(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return 'Ngân hàng thụ hưởng';
  return VIETQR_BANK_NAMES[clean] || clean;
}

interface CheckoutOrderView {
  orderCode: string;
  finalAmountVnd: number;
  discountVnd: number;
  amountVnd: number;
  planTier: string;
  skuTitle?: string;
  qrDataUrl?: string;
  checkoutUrl?: string | null;
  transferContent?: string;
  sandboxMode?: boolean;
  bankInfo?: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
}

export function BillingCheckoutModal({
  open,
  initialSku = 'pro_quarter',
  initialTab = 'vietqr',
  onClose,
  onActivated,
}: BillingCheckoutModalProps) {
  const showToast = useWordNestStore((s) => s.showToast);

  const [tab, setTab] = useState<'vietqr' | 'club'>(initialTab);
  const [selectedSku, setSelectedSku] = useState<CheckoutSkuOption>(initialSku);
  const [couponCode, setCouponCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  const [activeOrder, setActiveOrder] = useState<CheckoutOrderView | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [paidSuccess, setPaidSuccess] = useState<{
    title: string;
    detail: string;
  } | null>(null);

  // Phase 3 PA3 + BE-04 plan switch confirmation + timeout recovery + transient poll notice
  const [planSwitchWarning, setPlanSwitchWarning] = useState<{
    remainingDays: number;
    message: string;
    source: 'checkout' | 'club';
    isDowngrade?: boolean;
    currentPlanLabel?: string;
    targetPlanLabel?: string;
  } | null>(null);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [pollNotice, setPollNotice] = useState<string | null>(null);
  const [checkingPaymentNow, setCheckingPaymentNow] = useState(false);
  const [recheckCooldownSec, setRecheckCooldownSec] = useState(0);
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null);
  const [qrRemainingSec, setQrRemainingSec] = useState<number>(15 * 60);

  // Club code tab state
  const [clubCode, setClubCode] = useState('');
  const [redeemingClub, setRedeemingClub] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedClubTerms, setAcceptedClubTerms] = useState(false);

  const MAX_SETTLED_ORDER_CODES = 50;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const syncAbortRef = useRef<AbortController | null>(null);
  const onActivatedRef = useRef(onActivated);
  const showToastRef = useRef(showToast);
  const settledOrderCodesRef = useRef<Set<string>>(new Set());

  const recordSettledOrderCode = (orderCode: string) => {
    const clean = String(orderCode || '').trim();
    if (!clean) return;
    const set = settledOrderCodesRef.current;
    if (set.has(clean)) return;
    set.add(clean);
    while (set.size > MAX_SETTLED_ORDER_CODES) {
      const oldest = set.values().next().value;
      if (oldest === undefined) break;
      set.delete(oldest);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      syncAbortRef.current?.abort();
      syncAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    onActivatedRef.current = onActivated;
    showToastRef.current = showToast;
  }, [onActivated, showToast]);

  const applyVerifiedEntitlement = (
    snapshot: AuthMeEntitlementSnapshot,
    reason: EntitlementSyncReason,
    shouldBroadcast: boolean
  ) => {
    if (!snapshot.authenticated || !snapshot.user) return;
    if (snapshot.effectivePlanTier) {
      useWordNestStore.getState().setActivePlanTier(snapshot.effectivePlanTier);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ENTITLEMENT_DOM_EVENT, { detail: snapshot }));
    }
    if (shouldBroadcast) {
      broadcastEntitlementRefetch(reason);
    }
  };

  /**
   * P3-MED-1, P3-MED-3, FR-MED-1, FR-MED-2 & FR-LOW-1:
   * - ONLY invoked after Worker/server explicitly confirmed `paid`, `instantActivated`, or `redeem` success.
   * - Strictly validates `verifiedUser` (tier/role allowlists, not disabled, unexpired ISO `planExpiresAt`).
   * - Applies valid Worker fallback immediately to global store + broadcasts refetch signal so global
   *   entitlement is preserved even if modal closes or `/api/auth/me` fails transiently.
   * - Runs bounded retry (max 3 attempts, aborted on unmount) on `/api/auth/me` and refuses to overwrite
   *   a newer verified Worker user with a stale or timestamp-invalid `/api/auth/me` response.
   */
  const syncVerifiedEntitlement = async (opts: {
    reason: EntitlementSyncReason;
    verifiedUser?: unknown;
  }) => {
    let broadcasted = false;
    let appliedWorkerUser: PublicAuthUser | null = null;

    if (isValidVerifiedUserEntitlement(opts.verifiedUser, { requireUnexpiredPaid: true })) {
      appliedWorkerUser = opts.verifiedUser;
      applyVerifiedEntitlement(
        buildVerifiedEntitlementSnapshot(opts.verifiedUser),
        opts.reason,
        true
      );
      broadcasted = true;
    }

    syncAbortRef.current?.abort();
    const controller = new AbortController();
    syncAbortRef.current = controller;

    const meResult = await fetchAuthMeWithRetry({
      maxAttempts: 3,
      baseDelayMs: 800,
      signal: controller.signal,
    });
    if (syncAbortRef.current === controller) {
      syncAbortRef.current = null;
    }

    if (meResult.aborted) {
      return;
    }

    if (meResult.ok && meResult.data?.user) {
      if (shouldApplyIncomingEntitlement(appliedWorkerUser, meResult.data.user)) {
        applyVerifiedEntitlement(meResult.data, opts.reason, !broadcasted);
        broadcasted = true;
      }
    } else if (!broadcasted) {
      // Even if `/api/auth/me` failed all retries and no inline user was returned, notify sibling tabs to refetch
      broadcastEntitlementRefetch(opts.reason);
    }
  };

  const handleConfirmedOrderPaid = (opts: {
    orderCode: string;
    planTier: string;
    finalAmountVnd: number;
    method: 'vietqr' | 'coupon_100' | 'sandbox';
    title: string;
    detail: string;
    toastMessage: string;
    verifiedUser?: unknown;
  }) => {
    if (settledOrderCodesRef.current.has(opts.orderCode)) return;
    recordSettledOrderCode(opts.orderCode);

    setPollNotice(null);
    setPendingRecoveryCode(null);
    setRecheckCooldownSec(0);
    trackProductEvent('checkout_paid', {
      method: opts.method,
      plan_tier: opts.planTier,
      amount_vnd: opts.finalAmountVnd,
    });
    trackFunnelEvent('funnel_checkout_paid', {
      method: opts.method,
      plan_tier: opts.planTier,
      amount_vnd: opts.finalAmountVnd,
    });
    setPaidSuccess({
      title: opts.title,
      detail: opts.detail,
    });
    showToastRef.current(opts.toastMessage, 'success');

    const reason: EntitlementSyncReason =
      opts.method === 'coupon_100'
        ? 'coupon_100'
        : opts.method === 'sandbox'
          ? 'sandbox'
          : 'paid';
    void syncVerifiedEntitlement({ reason, verifiedUser: opts.verifiedUser }).finally(() => {
      if (mountedRef.current) {
        onActivatedRef.current?.();
      }
    });
  };

  // T3-06: Sync initialTab/initialSku and reset all transient checkout state whenever reopened
  const [prevModalSyncKey, setPrevModalSyncKey] = useState<string>(
    `${open}|${initialTab}|${initialSku}`
  );
  const currentModalSyncKey = `${open}|${initialTab}|${initialSku}`;
  if (currentModalSyncKey !== prevModalSyncKey) {
    setPrevModalSyncKey(currentModalSyncKey);
    if (open) {
      setTab(initialTab);
      setSelectedSku(initialSku);
      setActiveOrder(null);
      setError(null);
      setAuthRequired(false);
      setPaidSuccess(null);
      setPlanSwitchWarning(null);
      setPendingRecoveryCode(null);
      setPollNotice(null);
      setCheckingPaymentNow(false);
      setRecheckCooldownSec(0);
      setQrExpiresAt(null);
      setQrRemainingSec(15 * 60);
      setLoading(false);
      setRedeemingClub(false);
      setCopiedField(null);
      setCouponCode('');
      setClubCode('');
      setAcceptedTerms(false);
      setAcceptedClubTerms(false);
    }
  }

  useDialogA11y(open, dialogRef);
  // T3-05: Capture-phase LIFO Escape closes ONLY BillingCheckoutModal without closing AccountProfileModal parent
  useModalEscape(open, onClose);

  // Track funnel event & proactively detect unauthenticated visitors on public pages (UX-101)
  useEffect(() => {
    if (!open) return;
    let active = true;
    trackProductEvent('checkout_opened', {
      initial_sku: initialSku,
      initial_tab: initialTab,
    });
    trackFunnelEvent('funnel_checkout_open', {
      initial_sku: initialSku,
      initial_tab: initialTab,
    });
    void fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (res) => (res.ok ? ((await res.json()) as { authenticated?: boolean }) : null))
      .then((data) => {
        if (active && data && data.authenticated === false) {
          setAuthRequired(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, initialSku, initialTab]);

  // P3-MED-2 & P3-LOW-1: Concurrency-safe recursive setTimeout polling (inFlight + settled + AbortController + Retry-After)
  useEffect(() => {
    if (!open || !activeOrder || paidSuccess) return;
    const currentOrder = activeOrder;
    const loop = startOrderPollingLoop({
      orderCode: currentOrder.orderCode,
      baseDelayMs: 3_000,
      maxDelayMs: 60_000,
      onPaid: (data) => {
        handleConfirmedOrderPaid({
          orderCode: currentOrder.orderCode,
          planTier: currentOrder.planTier,
          finalAmountVnd: currentOrder.finalAmountVnd,
          method: 'vietqr',
          title: 'Thanh toán thành công — Gói học đã mở khóa!',
          detail: `Đơn #${currentOrder.orderCode} đã được xác nhận tự động. Toàn bộ quyền lợi của bạn đã sẵn sàng ngay bây giờ.`,
          toastMessage: 'Đã kích hoạt gói học WordNest thành công!',
          verifiedUser: data.user,
        });
      },
      onTerminalError: (reason, message) => {
        // FR-LOW-2: ONLY mark confirmed cancelled/expired as settled (NEVER `not_found`!)
        if (reason === 'cancelled' || reason === 'expired') {
          recordSettledOrderCode(currentOrder.orderCode);
        }
        setActiveOrder(null);
        setPollNotice(null);
        setError(message);
      },
      onAuthExpired: (message) => {
        setAuthRequired(true);
        setActiveOrder(null);
        setPollNotice(null);
        setError(message);
      },
      onNotice: (notice) => {
        setPollNotice(notice);
      },
    });
    return () => {
      loop.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeOrder?.orderCode, paidSuccess]);

  // Live countdown timer for active VietQR session (15 minutes standard PayOS window)
  useEffect(() => {
    if (!open || !activeOrder || paidSuccess || !qrExpiresAt) return;
    const updateRemaining = () => {
      const diff = Math.max(0, Math.ceil((qrExpiresAt - Date.now()) / 1000));
      setQrRemainingSec(diff);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [open, activeOrder, paidSuccess, qrExpiresAt]);

  // 3-second cooldown countdown for manual "Tôi đã chuyển khoản — Kiểm tra ngay" button
  useEffect(() => {
    if (!open || recheckCooldownSec <= 0) return;
    const timer = window.setTimeout(() => {
      setRecheckCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, recheckCooldownSec]);

  if (!open || typeof document === 'undefined') return null;

  const copyText = (field: string, text: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
  };

  const submitCheckout = async (acknowledgePlanSwitch: boolean) => {
    if (loading) return;
    if (!acceptedTerms) {
      setError(
        'Vui lòng tích đồng ý Điều khoản sử dụng, Chính sách thanh toán & hoàn tiền và Chính sách bảo mật trước khi tạo mã VietQR.'
      );
      return;
    }
    setError(null);
    setAuthRequired(false);
    setPendingRecoveryCode(null);
    setPollNotice(null);
    if (acknowledgePlanSwitch) {
      setPlanSwitchWarning(null);
    }
    setLoading(true);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skuId: selectedSku,
          couponCode: couponCode.trim() || undefined,
          ...(acknowledgePlanSwitch
            ? { acknowledgePlanSwitch: true, confirmPlanSwitch: true }
            : {}),
        }),
      });
      if (res.status === 401) {
        setAuthRequired(true);
        setPlanSwitchWarning(null);
        setError('Vui lòng đăng nhập tài khoản WordNest trước khi tạo mã VietQR để gói được gắn đúng tài khoản của bạn.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        requiresAcknowledgement?: boolean;
        requiresConfirmation?: boolean;
        isDowngrade?: boolean;
        remainingDays?: number;
        currentPlanLabel?: string;
        targetPlanLabel?: string;
        retryable?: boolean;
        pendingOrderCode?: string;
        instantActivated?: boolean;
        sandboxMode?: boolean;
        order?: {
          orderCode: string;
          status?: string;
          finalAmountVnd: number;
          discountVnd: number;
          amountVnd: number;
          planTier: string;
        };
        qrDataUrl?: string;
        checkoutUrl?: string | null;
        transferContent?: string;
        bankInfo?: {
          bankName: string;
          accountNumber: string;
          accountName: string;
        };
        user?: PublicAuthUser;
        error?: string;
      };

      // Policy PA3 / BE-04: cross-plan switches require explicit user confirmation
      if (
        res.status === 409 &&
        (data.code === 'PLAN_SWITCH_ACK_REQUIRED' ||
          data.code === 'PLAN_SWITCH_CONFIRMATION_REQUIRED' ||
          data.requiresAcknowledgement ||
          data.requiresConfirmation)
      ) {
        const remaining =
          typeof data.remainingDays === 'number' && Number.isFinite(data.remainingDays)
            ? data.remainingDays
            : 0;
        const matchedTargetSku = SKU_OPTIONS.find((s) => s.id === selectedSku);
        setPlanSwitchWarning({
          remainingDays: remaining,
          source: 'checkout',
          isDowngrade: data.isDowngrade === true,
          currentPlanLabel: data.currentPlanLabel,
          targetPlanLabel: data.targetPlanLabel || matchedTargetSku?.title,
          message:
            data.error ||
            `Bạn đang có gói học khác còn ${remaining} ngày. Khi chuyển sang gói mới, thời hạn sẽ tính mới từ hôm nay (chưa cộng dồn ngày còn lại).`,
        });
        return;
      }

      if (!res.ok || !data.ok || !data.order) {
        if (data.retryable && data.pendingOrderCode) {
          setPendingRecoveryCode(data.pendingOrderCode);
        }
        setError(data.error || 'Chưa thể tạo mã VietQR lúc này.');
        return;
      }

      setPlanSwitchWarning(null);

      // Only grant instant success when server explicitly confirmed `instantActivated` + `paid`
      if (data.instantActivated && data.order.status === 'paid') {
        handleConfirmedOrderPaid({
          orderCode: data.order.orderCode,
          planTier: data.order.planTier,
          finalAmountVnd: data.order.finalAmountVnd,
          method: 'coupon_100',
          title: 'Kích hoạt thành công với mã ưu đãi 100%!',
          detail: `Đơn #${data.order.orderCode} đã được mở khóa tức thì trên tài khoản của bạn.`,
          toastMessage: 'Đã kích hoạt gói học thành công!',
          verifiedUser: data.user,
        });
        return;
      }

      // Pending VietQR / checkoutUrl: NEVER grant entitlement until Worker confirms payment!
      const matchedSku = SKU_OPTIONS.find((s) => s.id === selectedSku);
      setQrExpiresAt(Date.now() + 15 * 60_000);
      setQrRemainingSec(15 * 60);
      setRecheckCooldownSec(0);
      trackFunnelEvent('funnel_checkout_qr_created', {
        sku: selectedSku,
        plan_tier: data.order.planTier,
      });
      setActiveOrder({
        ...data.order,
        skuTitle: matchedSku?.title,
        qrDataUrl: data.qrDataUrl,
        checkoutUrl: data.checkoutUrl ?? null,
        transferContent: data.transferContent,
        sandboxMode: data.sandboxMode,
        bankInfo: data.bankInfo,
      });
    } catch {
      setError('Không thể kết nối máy chủ thanh toán. Vui lòng kiểm tra kết nối Internet và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    await submitCheckout(false);
  };

  const handleCheckPendingRecovery = async () => {
    if (!pendingRecoveryCode || loading) return;
    setLoading(true);
    setError(null);
    setAuthRequired(false);
    try {
      const res = await fetch(
        `/api/billing/orders/${encodeURIComponent(pendingRecoveryCode)}`,
        { cache: 'no-store' }
      );
      // P3-LOW-2: Explicitly handle expired session (HTTP 401) during pending recovery
      if (res.status === 401) {
        setAuthRequired(true);
        setPendingRecoveryCode(null);
        setError('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại để tiếp tục kiểm tra trạng thái đơn hàng.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        paid?: boolean;
        error?: string;
        user?: PublicAuthUser;
        order?: {
          orderCode: string;
          status?: string;
          finalAmountVnd: number;
          discountVnd: number;
          amountVnd: number;
          planTier: string;
        };
      };
      if (res.ok && data.ok && data.order) {
        if (data.paid === true && data.order.status === 'paid') {
          handleConfirmedOrderPaid({
            orderCode: data.order.orderCode,
            planTier: data.order.planTier,
            finalAmountVnd: data.order.finalAmountVnd,
            method: 'vietqr',
            title: 'Thanh toán thành công — Gói học đã mở khóa!',
            detail: `Đơn #${data.order.orderCode} đã được xác nhận tự động. Toàn bộ quyền lợi của bạn đã sẵn sàng ngay bây giờ.`,
            toastMessage: 'Đã kích hoạt gói học WordNest thành công!',
            verifiedUser: data.user,
          });
          return;
        }
        if (data.order.status === 'cancelled' || data.order.status === 'expired') {
          recordSettledOrderCode(data.order.orderCode);
          setPendingRecoveryCode(null);
          setError(`Đơn hàng #${data.order.orderCode} đã ${data.order.status === 'cancelled' ? 'bị hủy' : 'hết hạn'}. Bạn có thể tạo mã VietQR mới.`);
          return;
        }
        setError(`Đơn #${data.order.orderCode} vẫn đang chờ đối soát từ ngân hàng. Vui lòng kiểm tra lại sau vài giây.`);
        return;
      }
      setError(data.error || 'Chưa thể kiểm tra trạng thái đơn hàng lúc này.');
    } catch {
      setError('Không thể kết nối máy chủ để kiểm tra đơn hàng.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCheckPayment = async () => {
    if (!activeOrder || checkingPaymentNow || recheckCooldownSec > 0 || paidSuccess) return;
    setCheckingPaymentNow(true);
    setPollNotice(null);
    setError(null);
    trackFunnelEvent('funnel_checkout_recheck', {
      plan_tier: activeOrder.planTier,
    });
    let shouldApplyCooldown = true;
    try {
      const res = await fetch(
        `/api/billing/orders/${encodeURIComponent(activeOrder.orderCode)}`,
        { cache: 'no-store' }
      );
      if (res.status === 401) {
        shouldApplyCooldown = false;
        setAuthRequired(true);
        setActiveOrder(null);
        setError('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại để tiếp tục kiểm tra trạng thái đơn hàng.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        paid?: boolean;
        error?: string;
        user?: PublicAuthUser;
        order?: {
          orderCode: string;
          status?: string;
          finalAmountVnd: number;
          planTier: string;
        };
      };
      if (res.ok && data.ok && data.order) {
        if (data.paid === true && data.order.status === 'paid') {
          shouldApplyCooldown = false;
          handleConfirmedOrderPaid({
            orderCode: data.order.orderCode,
            planTier: data.order.planTier,
            finalAmountVnd: data.order.finalAmountVnd,
            method: 'vietqr',
            title: 'Thanh toán thành công — Gói học đã mở khóa!',
            detail: `Đơn #${data.order.orderCode} đã được xác nhận tự động. Toàn bộ quyền lợi của bạn đã sẵn sàng ngay bây giờ.`,
            toastMessage: 'Đã kích hoạt gói học WordNest thành công!',
            verifiedUser: data.user,
          });
          return;
        }
        if (data.order.status === 'cancelled' || data.order.status === 'expired') {
          shouldApplyCooldown = false;
          recordSettledOrderCode(data.order.orderCode);
          setActiveOrder(null);
          setError(
            `Đơn hàng #${data.order.orderCode} đã ${data.order.status === 'cancelled' ? 'bị hủy' : 'hết hạn'}. Bạn có thể tạo mã VietQR mới.`
          );
          return;
        }
        setPollNotice(
          'Ngân hàng có thể cần 10–30 giây, bạn bấm kiểm tra lại sau giây lát nhé (hệ thống vẫn đang tự đối soát mỗi 3 giây).'
        );
        return;
      }
      setPollNotice(
        data.error ||
          'Ngân hàng có thể cần 10–30 giây, bạn bấm kiểm tra lại sau giây lát nhé.'
      );
    } catch {
      setPollNotice('Kết nối tạm chập chờn — ngân hàng có thể cần 10–30 giây, bạn bấm kiểm tra lại sau giây lát nhé.');
    } finally {
      setCheckingPaymentNow(false);
      if (shouldApplyCooldown && mountedRef.current) {
        setRecheckCooldownSec(3);
      }
    }
  };

  const handleSandboxConfirm = async () => {
    if (!activeOrder || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: activeOrder.orderCode }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Không thể giả lập xác nhận đơn.');
        return;
      }
      handleConfirmedOrderPaid({
        orderCode: activeOrder.orderCode,
        planTier: activeOrder.planTier,
        finalAmountVnd: activeOrder.finalAmountVnd,
        method: 'sandbox',
        title: 'Thanh toán thành công — Gói học đã mở khóa!',
        detail: `Đơn #${activeOrder.orderCode} (${formatVnd(activeOrder.finalAmountVnd)}) đã tự động kích hoạt gói & gửi biên lai.`,
        toastMessage: 'Đã kích hoạt gói học WordNest thành công!',
      });
    } catch {
      setError('Lỗi kết nối khi giả lập xác nhận đơn.');
    } finally {
      setLoading(false);
    }
  };

  const submitRedeemClub = async (confirmPlanSwitch: boolean) => {
    if (redeemingClub) return;
    if (!acceptedClubTerms) {
      setError(
        'Vui lòng tích đồng ý Điều khoản sử dụng và Chính sách bảo mật trước khi kích hoạt mã CLB.'
      );
      return;
    }
    setError(null);
    setAuthRequired(false);
    if (confirmPlanSwitch) {
      setPlanSwitchWarning(null);
    }
    const clean = clubCode.trim().toUpperCase();
    if (!clean) {
      setError('Vui lòng nhập mã kích hoạt Lớp học / CLB.');
      return;
    }
    setRedeemingClub(true);
    try {
      const res = await fetch('/api/billing/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: clean,
          ...(confirmPlanSwitch ? { confirmPlanSwitch: true, acknowledgePlanSwitch: true } : {}),
        }),
      });
      if (res.status === 401) {
        setAuthRequired(true);
        setPlanSwitchWarning(null);
        setError('Vui lòng đăng nhập tài khoản WordNest trước khi nhập mã kích hoạt CLB.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        requiresAcknowledgement?: boolean;
        requiresConfirmation?: boolean;
        isDowngrade?: boolean;
        remainingDays?: number;
        currentPlanLabel?: string;
        targetPlanLabel?: string;
        clubName?: string | null;
        expiresAt?: string;
        user?: PublicAuthUser;
        error?: string;
      };
      if (
        res.status === 409 &&
        (data.code === 'PLAN_SWITCH_ACK_REQUIRED' ||
          data.code === 'PLAN_SWITCH_CONFIRMATION_REQUIRED' ||
          data.requiresAcknowledgement ||
          data.requiresConfirmation)
      ) {
        const remaining =
          typeof data.remainingDays === 'number' && Number.isFinite(data.remainingDays)
            ? data.remainingDays
            : 0;
        setPlanSwitchWarning({
          remainingDays: remaining,
          source: 'club',
          isDowngrade: data.isDowngrade === true,
          currentPlanLabel: data.currentPlanLabel,
          targetPlanLabel: data.targetPlanLabel || 'Lớp Học / CLB',
          message:
            data.error ||
            `Bạn đang có gói học khác còn ${remaining} ngày. Vui lòng xác nhận để kích hoạt mã Lớp học / CLB.`,
        });
        return;
      }
      if (!res.ok || !data.ok) {
        setError(data.error || 'Mã kích hoạt không hợp lệ hoặc đã hết lượt.');
        return;
      }
      setPlanSwitchWarning(null);
      const expText = data.expiresAt
        ? new Date(data.expiresAt).toLocaleDateString('vi-VN')
        : '';
      trackProductEvent('checkout_paid', {
        method: 'club_code',
        plan_tier: 'club',
      });
      trackFunnelEvent('funnel_club_redeemed', {
        plan_tier: 'club',
      });
      setPaidSuccess({
        title: 'Kích hoạt mã Lớp Học / CLB thành công!',
        detail: `Tài khoản của bạn đã mở khóa quyền lợi Lớp Học / CLB (${CLUB_PLAN.tutorQuotaLimit} lượt Cô My · ${CLUB_PLAN.aoedeQuotaLimit} giọng Aoede · ${CLUB_PLAN.swGradeLimit} chấm Nói/Viết/${CLUB_PLAN.tutorQuotaPeriod})${data.clubName ? ` · ${data.clubName}` : ''}${expText ? ` đến ngày ${expText}` : ''}.`,
      });
      showToast('Đã kích hoạt mã CLB thành công!', 'success');
      void syncVerifiedEntitlement({
        reason: 'club_redeem',
        verifiedUser: data.user,
      }).finally(() => {
        if (mountedRef.current) {
          onActivatedRef.current?.();
        }
      });
    } catch {
      setError('Không thể kết nối kiểm tra mã kích hoạt lúc này.');
    } finally {
      setRedeemingClub(false);
    }
  };

  const handleRedeemClub = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitRedeemClub(false);
  };

  const qrCountdownMinutes = String(Math.floor(qrRemainingSec / 60)).padStart(2, '0');
  const qrCountdownSeconds = String(qrRemainingSec % 60).padStart(2, '0');

  const planSwitchTitle = planSwitchWarning
    ? planSwitchWarning.source === 'club'
      ? `Xác nhận chuyển sang ${planSwitchWarning.targetPlanLabel || 'gói Lớp Học / CLB'}${
          planSwitchWarning.remainingDays > 0
            ? ` (gói hiện tại còn ${planSwitchWarning.remainingDays} ngày)`
            : ''
        }`
      : planSwitchWarning.isDowngrade
        ? `Cảnh báo hạ gói${
            planSwitchWarning.currentPlanLabel ? ` ${planSwitchWarning.currentPlanLabel}` : ''
          } → ${planSwitchWarning.targetPlanLabel || 'gói mới'}${
            planSwitchWarning.remainingDays > 0
              ? ` (còn ${planSwitchWarning.remainingDays} ngày)`
              : ''
          }`
        : `Xác nhận chuyển đổi gói${
            planSwitchWarning.currentPlanLabel ? ` ${planSwitchWarning.currentPlanLabel}` : ''
          } → ${planSwitchWarning.targetPlanLabel || 'gói mới'}${
            planSwitchWarning.remainingDays > 0
              ? ` (còn ${planSwitchWarning.remainingDays} ngày)`
              : ''
          }`
    : '';

  return createPortal(
    <div
      data-zone="billing"
      className="fixed inset-0 m-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="billing-checkout-title"
      data-testid="billing-checkout-modal"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg)',
          borderColor: 'var(--border2)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 px-4 sm:px-6 py-3.5 sm:py-4 border-b flex items-start sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 id="billing-checkout-title" className="text-base sm:text-lg font-bold leading-snug">
                  Nâng cấp WordNest
                </h2>
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  VietQR 24/7
                </span>
              </div>
              <p className="text-xs leading-snug" style={{ color: 'var(--text3)' }}>
                Chuyển khoản QR mở gói sau ~5 giây · Hỗ trợ mã giảm giá &amp; mã CLB
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={onClose}
            aria-label="Đóng hộp thoại thanh toán"
            className="shrink-0"
            style={{ backgroundColor: 'var(--bg2)' }}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Subtle High-Trust Verification Strip */}
          <div
            data-testid="billing-trust-strip"
            className="rounded-xl border px-3 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--zone-tint)',
              borderColor: 'var(--zone-border)',
              color: 'var(--text2)',
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
              PayOS VietQR
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
              Mã hóa SSL
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
              Kích hoạt tự động 24/7
            </span>
          </div>

          {/* Success Celebration State */}
          {paidSuccess ? (
            <div
              data-testid="billing-success-state"
              className="rounded-2xl border p-6 text-center space-y-4"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderColor: 'var(--green-border)',
              }}
            >
              <div
                className="w-14 h-14 rounded-full mx-auto flex items-center justify-center"
                style={{ backgroundColor: 'var(--card)', color: 'var(--green-text)' }}
              >
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold" style={{ color: 'var(--green-text)' }}>
                  {paidSuccess.title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {paidSuccess.detail}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <ButtonLink
                  href="/?app=1"
                  onClick={onClose}
                  variant="primary"
                  size="lg"
                >
                  Vào bàn học ngay →
                </ButtonLink>
              </div>
            </div>
          ) : (
            <>
              {/* 2-Tab Switcher: VietQR vs Club Activation Code */}
              <div
                className="grid grid-cols-2 p-1 rounded-2xl border gap-1"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  data-testid="billing-tab-vietqr"
                  onClick={() => {
                    setTab('vietqr');
                    setError(null);
                    setPlanSwitchWarning(null);
                    setPendingRecoveryCode(null);
                  }}
                  className="py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: tab === 'vietqr' ? 'var(--accent)' : 'transparent',
                    color: tab === 'vietqr' ? '#fff' : 'var(--text2)',
                  }}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Thanh toán VietQR
                </button>
                <button
                  type="button"
                  data-testid="billing-tab-club"
                  onClick={() => {
                    setTab('club');
                    setError(null);
                    setPlanSwitchWarning(null);
                    setPendingRecoveryCode(null);
                  }}
                  className="py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: tab === 'club' ? 'var(--accent)' : 'transparent',
                    color: tab === 'club' ? '#fff' : 'var(--text2)',
                  }}
                >
                  <Ticket className="w-3.5 h-3.5" />
                  Mã kích hoạt CLB
                </button>
              </div>

              {authRequired && !error && (
                <div
                  data-testid="billing-auth-precheck-banner"
                  className="rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2.5"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                >
                  <span className="leading-snug">
                    <strong>Bạn chưa đăng nhập:</strong> Đăng nhập tài khoản WordNest trước để hệ thống gắn gói đúng tài khoản sau khi chuyển khoản.
                  </span>
                  <ButtonLink
                    href="/?login=1"
                    onClick={onClose}
                    variant="primary"
                    size="sm"
                    className="shrink-0"
                  >
                    Đăng nhập ngay →
                  </ButtonLink>
                </div>
              )}

              {planSwitchWarning && (
                <div
                  role="alert"
                  data-testid="billing-pa3-warning"
                  className="rounded-2xl border p-4 text-xs space-y-3"
                  style={{
                    backgroundColor: 'var(--amber-soft)',
                    borderColor: 'var(--amber-border)',
                    color: 'var(--text)',
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--amber-text)' }} />
                    <div className="space-y-1">
                      <div className="font-bold" style={{ color: 'var(--amber-text)' }}>
                        {planSwitchTitle}
                      </div>
                      <p className="leading-relaxed" style={{ color: 'var(--text2)' }}>
                        {planSwitchWarning.message}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      data-testid="billing-pa3-confirm-btn"
                      className="whitespace-normal text-center"
                      loading={loading || redeemingClub}
                      onClick={() =>
                        void (planSwitchWarning.source === 'club'
                          ? submitRedeemClub(true)
                          : submitCheckout(true))
                      }
                    >
                      {loading || redeemingClub
                        ? 'Đang xử lý...'
                        : planSwitchWarning.source === 'club'
                          ? 'Tôi đã hiểu, tiếp tục kích hoạt mã CLB'
                          : 'Tôi đã hiểu, tiếp tục chuyển gói'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      data-testid="billing-pa3-cancel-btn"
                      disabled={loading || redeemingClub}
                      onClick={() => setPlanSwitchWarning(null)}
                    >
                      Hủy, giữ gói hiện tại
                    </Button>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  data-testid="billing-error-banner"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-medium flex flex-col gap-2"
                  style={{
                    backgroundColor: 'var(--red-soft)',
                    borderColor: 'var(--red-border)',
                    color: 'var(--red-text)',
                  }}
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  {authRequired && (
                    <ButtonLink
                      href="/?login=1"
                      onClick={onClose}
                      variant="primary"
                      size="sm"
                      className="self-start"
                    >
                      Đi tới trang Đăng nhập →
                    </ButtonLink>
                  )}
                  {pendingRecoveryCode && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      data-testid="billing-check-pending-btn"
                      loading={loading}
                      onClick={() => void handleCheckPendingRecovery()}
                      className="self-start"
                    >
                      {loading
                        ? 'Đang kiểm tra...'
                        : `Kiểm tra trạng thái đơn #${pendingRecoveryCode}`}
                    </Button>
                  )}
                </div>
              )}

              {tab === 'vietqr' ? (
                activeOrder ? (
                  /* ═══ STEP 2: DYNAMIC VIETQR CODE + LIVE 3s POLLING ═══ */
                  <div className="space-y-4" data-testid="billing-qr-panel">
                    <div
                      className="rounded-2xl border p-4 sm:p-5 flex flex-col items-center text-center gap-3"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <div
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                        >
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Đang chờ ngân hàng xác nhận · Tự mở gói sau ~5 giây
                        </div>
                        <div
                          data-testid="billing-qr-countdown"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold tabular-nums"
                          style={{
                            backgroundColor: qrRemainingSec <= 120 ? 'var(--amber-soft)' : 'var(--bg)',
                            borderColor: qrRemainingSec <= 120 ? 'var(--amber-border)' : 'var(--border)',
                            color: qrRemainingSec <= 120 ? 'var(--amber-text)' : 'var(--text2)',
                          }}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          {qrRemainingSec > 0
                            ? `Hết hạn sau ${qrCountdownMinutes}:${qrCountdownSeconds}`
                            : 'Mã QR có thể đã hết hạn'}
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        fullWidth
                        data-testid="billing-recheck-now"
                        loading={checkingPaymentNow}
                        disabled={checkingPaymentNow || recheckCooldownSec > 0}
                        onClick={() => void handleManualCheckPayment()}
                        leftIcon={<RefreshCw className="w-4 h-4" />}
                        className="shadow-xs"
                      >
                        {checkingPaymentNow
                          ? 'Đang kiểm tra giao dịch...'
                          : recheckCooldownSec > 0
                            ? `Tôi đã chuyển khoản — Kiểm tra lại sau ${recheckCooldownSec}s`
                            : 'Tôi đã chuyển khoản — Kiểm tra ngay'}
                      </Button>

                      {pollNotice && (
                        <div
                          role="status"
                          aria-live="polite"
                          data-testid="billing-poll-notice"
                          className="w-full rounded-xl border px-3 py-2 text-[11px] leading-snug text-left"
                          style={{
                            backgroundColor: 'var(--amber-soft)',
                            borderColor: 'var(--amber-border)',
                            color: 'var(--amber-text)',
                          }}
                        >
                          {pollNotice}
                        </div>
                      )}

                      {activeOrder.skuTitle && (
                        <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                          {activeOrder.skuTitle} · Đơn #{activeOrder.orderCode}
                        </div>
                      )}

                      {activeOrder.qrDataUrl && (
                        <div className="p-3 rounded-2xl bg-white border shadow-xs" style={{ borderColor: 'var(--border)' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeOrder.qrDataUrl}
                            alt={`Mã VietQR đơn ${activeOrder.orderCode}`}
                            width={220}
                            height={220}
                            className="w-[220px] h-[220px] object-contain"
                          />
                        </div>
                      )}

                      {/* 1-Phone Mobile Action Buttons: Download QR Image + Open PayOS Checkout */}
                      {(activeOrder.qrDataUrl || activeOrder.checkoutUrl) && (
                        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                          {activeOrder.qrDataUrl && (
                            <a
                              href={activeOrder.qrDataUrl}
                              download={`WordNest-VietQR-${activeOrder.orderCode}.png`}
                              data-testid="billing-download-qr-btn"
                              className={getButtonClassName({
                                variant: 'secondary',
                                size: 'lg',
                                fullWidth: true,
                                className: 'text-xs',
                              })}
                              style={getButtonStyle('secondary', { backgroundColor: 'var(--bg)' })}
                            >
                              <Download className="w-4 h-4 shrink-0" />
                              <span>Lưu ảnh QR về máy</span>
                            </a>
                          )}
                          {activeOrder.checkoutUrl && (
                            <a
                              href={activeOrder.checkoutUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="billing-open-payos-btn"
                              className={getButtonClassName({
                                variant: 'primary',
                                size: 'lg',
                                fullWidth: true,
                                className: 'text-xs',
                              })}
                              style={getButtonStyle('primary')}
                            >
                              <ExternalLink className="w-4 h-4 shrink-0" />
                              <span>Mở trang PayOS / App NH</span>
                            </a>
                          )}
                        </div>
                      )}

                      <div className="w-full space-y-2 text-left text-xs">
                        {activeOrder.bankInfo && (
                          <div
                            data-testid="billing-bank-info-card"
                            className="rounded-xl border px-3.5 py-2.5 space-y-1.5"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                          >
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                              <Building2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Thông tin chuyển khoản (dùng nếu chuyển tay trên 1 điện thoại)</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span style={{ color: 'var(--text3)' }}>Ngân hàng</span>
                              <span className="font-semibold text-right">
                                {formatBankDisplayName(activeOrder.bankInfo.bankName)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span style={{ color: 'var(--text3)' }}>Số tài khoản</span>
                              <div className="flex items-center gap-1.5">
                                <code className="font-mono font-bold text-xs">
                                  {activeOrder.bankInfo.accountNumber}
                                </code>
                                <button
                                  type="button"
                                  data-testid="billing-copy-account-btn"
                                  onClick={() => copyText('account', activeOrder.bankInfo?.accountNumber || '')}
                                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border hover:opacity-85 cursor-pointer shrink-0"
                                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                                  title="Sao chép số tài khoản"
                                  aria-label="Sao chép số tài khoản"
                                >
                                  {copiedField === 'account' ? (
                                    <Check className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                                  )}
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span style={{ color: 'var(--text3)' }}>Chủ tài khoản</span>
                              <span className="font-semibold text-right">
                                {activeOrder.bankInfo.accountName}
                              </span>
                            </div>
                          </div>
                        )}
                        <div
                          className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <span style={{ color: 'var(--text3)' }}>Số tiền cần chuyển</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm tabular-nums" style={{ color: 'var(--accent-text)' }}>
                              {formatVnd(activeOrder.finalAmountVnd)}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText('amount', String(activeOrder.finalAmountVnd))}
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border hover:opacity-85 cursor-pointer shrink-0"
                              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                              title="Sao chép số tiền"
                              aria-label="Sao chép số tiền"
                            >
                              {copiedField === 'amount' ? (
                                <Check className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                              ) : (
                                <Copy className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                              )}
                            </button>
                          </div>
                        </div>

                        <div
                          className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <span style={{ color: 'var(--text3)' }}>Nội dung chuyển khoản</span>
                          <div className="flex items-center gap-2">
                            <code className="font-mono font-bold text-xs">
                              {activeOrder.transferContent || `WORDNEST ${activeOrder.orderCode}`}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  'desc',
                                  activeOrder.transferContent || `WORDNEST ${activeOrder.orderCode}`
                                )
                              }
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border hover:opacity-85 cursor-pointer shrink-0"
                              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                              title="Sao chép nội dung chuyển khoản"
                              aria-label="Sao chép nội dung chuyển khoản"
                            >
                              {copiedField === 'desc' ? (
                                <Check className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                              ) : (
                                <Copy className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                              )}
                            </button>
                          </div>
                        </div>

                        {activeOrder.discountVnd > 0 && (
                          <div className="text-[11px] font-medium px-1" style={{ color: 'var(--green-text)' }}>
                            ✓ Đã áp dụng giảm giá {formatVnd(activeOrder.discountVnd)} (giá gốc{' '}
                            {formatVnd(activeOrder.amountVnd)}).
                          </div>
                        )}
                      </div>

                      {activeOrder.sandboxMode && (
                        <div
                          className="w-full rounded-xl border p-3 text-left space-y-2"
                          style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)' }}
                        >
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                            Chế độ thử nghiệm nội bộ (chưa gắn khóa PayOS thật)
                          </div>
                          <Button
                            type="button"
                            variant="success"
                            size="md"
                            fullWidth
                            data-testid="billing-sandbox-confirm-btn"
                            className="whitespace-normal text-center"
                            loading={loading}
                            onClick={() => void handleSandboxConfirm()}
                            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                          >
                            Giả lập ngân hàng báo đã chuyển khoản thành công
                          </Button>
                        </div>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveOrder(null)}
                      className="px-2"
                    >
                      ← Chọn gói khác hoặc đổi mã giảm giá
                    </Button>
                  </div>
                ) : (
                  /* ═══ STEP 1: CHOOSE SKU + OPTIONAL COUPON ═══ */
                  <form onSubmit={handleCreateCheckout} className="space-y-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                        1. Chọn gói bạn muốn nâng cấp
                      </label>
                      <div className="space-y-2">
                        {SKU_OPTIONS.map((sku) => {
                          const active = selectedSku === sku.id;
                          return (
                            <button
                              key={sku.id}
                              type="button"
                              data-testid={`sku-option-${sku.id}`}
                              onClick={() => {
                                setSelectedSku(sku.id);
                                setPlanSwitchWarning(null);
                              }}
                              className="w-full text-left rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-all cursor-pointer"
                              style={{
                                backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                                borderColor: active ? 'var(--accent)' : 'var(--border)',
                              }}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold">{sku.title}</span>
                                  {sku.badge && (
                                    <span
                                      className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                                      style={{ backgroundColor: 'var(--accent)' }}
                                    >
                                      {sku.badge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--text2)' }}>
                                  {sku.subText}
                                </p>
                              </div>
                              <div
                                className="text-sm sm:text-base font-bold tabular-nums shrink-0"
                                style={{ color: active ? 'var(--accent-text)' : 'var(--text)' }}
                              >
                                {sku.priceText}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="wn-checkout-coupon"
                        className="block text-xs font-semibold"
                        style={{ color: 'var(--text2)' }}
                      >
                        2. Mã giảm giá (nếu có)
                      </label>
                      <div className="relative">
                        <Tag
                          className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          style={{ color: 'var(--text3)' }}
                        />
                        <input
                          id="wn-checkout-coupon"
                          data-testid="billing-coupon-input"
                          type="text"
                          value={couponCode}
                          onChange={(e) => {
                            setCouponCode(e.target.value.toUpperCase());
                            setPlanSwitchWarning(null);
                          }}
                          placeholder="Ví dụ: FOUNDER300"
                          className="w-full h-11 pl-10 pr-3.5 rounded-xl border text-sm font-mono uppercase outline-none"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border2)',
                            color: 'var(--text)',
                          }}
                        />
                      </div>
                    </div>

                    {/* Tóm tắt đơn hàng (LEGAL-02) */}
                    {(() => {
                      const skuSpec = BILLING_SKUS[selectedSku];
                      const skuOpt = SKU_OPTIONS.find((s) => s.id === selectedSku);
                      const trimmedCoupon = couponCode.trim().toUpperCase();
                      return (
                        <div
                          data-testid="billing-order-summary"
                          className="rounded-2xl border p-3.5 space-y-2 text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <div className="font-bold" style={{ color: 'var(--text)' }}>
                            Tóm tắt đơn hàng
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text3)' }}>Gói đăng ký</span>
                            <span className="font-semibold text-right" style={{ color: 'var(--text)' }}>
                              {skuOpt?.title || skuSpec.name}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text3)' }}>Thời hạn thực cấp</span>
                            <span className="font-semibold text-right" style={{ color: 'var(--text)' }}>
                              {skuSpec.durationDays} ngày · Không tự động gia hạn
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                            <span style={{ color: 'var(--text3)' }}>Giá niêm yết</span>
                            <span className="font-bold text-sm tabular-nums" style={{ color: 'var(--accent-text)' }}>
                              {formatVnd(skuSpec.amountVnd)}
                            </span>
                          </div>
                          <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
                            {trimmedCoupon
                              ? `Mã giảm giá "${trimmedCoupon}" sẽ được kiểm tra và trừ ngay khi tạo mã QR.`
                              : 'Mã giảm giá (nếu đã nhập) sẽ được trừ ngay khi tạo mã QR.'}
                          </p>
                        </div>
                      );
                    })()}

                    <label
                      htmlFor="wn-checkout-terms"
                      className="flex items-start gap-2.5 text-[11.5px] leading-relaxed cursor-pointer select-none"
                      style={{ color: 'var(--text2)' }}
                    >
                      <input
                        id="wn-checkout-terms"
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => {
                          setAcceptedTerms(e.target.checked);
                          if (error) setError(null);
                        }}
                        data-testid="billing-terms-checkbox"
                        className="mt-0.5 w-4 h-4 rounded shrink-0 accent-[var(--accent)] cursor-pointer"
                      />
                      <span>
                        Tôi đã đọc và đồng ý với{' '}
                        <a
                          href="/dieu-khoan"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold underline"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          Điều khoản sử dụng
                        </a>
                        ,{' '}
                        <a
                          href="/chinh-sach-hoan-tien"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold underline"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          Chính sách thanh toán &amp; hoàn tiền
                        </a>{' '}
                        và{' '}
                        <a
                          href="/chinh-sach-bao-mat"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold underline"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          Chính sách bảo mật
                        </a>
                        .
                      </span>
                    </label>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      loading={loading}
                      disabled={!acceptedTerms || loading}
                      data-testid="billing-create-qr-btn"
                      leftIcon={<QrCode className="w-4 h-4" />}
                      className="shadow-sm"
                    >
                      {loading ? 'Đang tạo mã VietQR...' : 'Tạo mã VietQR thanh toán ngay'}
                    </Button>

                    <p className="text-[11px] flex items-center justify-center gap-1.5" style={{ color: 'var(--text3)' }}>
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
                      Thanh toán an toàn qua cổng PayOS · Tự động gửi biên lai về email
                    </p>
                  </form>
                )
              ) : (
                /* ═══ TAB 2: CLUB / B2B ACTIVATION CODE ═══ */
                <form onSubmit={handleRedeemClub} className="space-y-4" data-testid="billing-club-form">
                  <div
                    className="rounded-2xl border p-4 space-y-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Gift className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                      Nhập mã kích hoạt từ Lớp Học / CLB Tiếng Anh
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                      Nhập mã do Ban Chủ Nhiệm CLB hoặc giáo viên cấp để kích hoạt ngay tài khoản <strong>Lớp Học / CLB</strong> ({CLUB_PLAN.tutorQuotaLimit} lượt Cô My · {CLUB_PLAN.aoedeQuotaLimit} giọng Aoede · {CLUB_PLAN.swGradeLimit} chấm Nói/Viết/{CLUB_PLAN.tutorQuotaPeriod}) kèm chứng nhận tên CLB.
                    </p>
                    <input
                      type="text"
                      data-testid="billing-club-code-input"
                      value={clubCode}
                      onChange={(e) => setClubCode(e.target.value.toUpperCase())}
                      placeholder={`Ví dụ: CLB-BK-${COPYRIGHT_YEAR}-01`}
                      className="w-full h-11 px-4 rounded-xl border text-center font-mono text-sm font-bold tracking-widest uppercase outline-none"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    />
                  </div>

                  <label
                    htmlFor="wn-club-terms"
                    className="flex items-start gap-2.5 text-[11.5px] leading-relaxed cursor-pointer select-none"
                    style={{ color: 'var(--text2)' }}
                  >
                    <input
                      id="wn-club-terms"
                      type="checkbox"
                      checked={acceptedClubTerms}
                      onChange={(e) => {
                        setAcceptedClubTerms(e.target.checked);
                        if (error) setError(null);
                      }}
                      data-testid="billing-club-terms-checkbox"
                      className="mt-0.5 w-4 h-4 rounded shrink-0 accent-[var(--accent)] cursor-pointer"
                    />
                    <span>
                      Tôi đã đọc và đồng ý với{' '}
                      <a
                        href="/dieu-khoan"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold underline"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        Điều khoản sử dụng
                      </a>{' '}
                      và{' '}
                      <a
                        href="/chinh-sach-bao-mat"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold underline"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        Chính sách bảo mật
                      </a>
                      .
                    </span>
                  </label>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={redeemingClub}
                    disabled={!acceptedClubTerms || redeemingClub}
                    data-testid="billing-club-submit-btn"
                    leftIcon={<Ticket className="w-4 h-4" />}
                    className="shadow-sm"
                  >
                    {redeemingClub ? 'Đang kiểm tra mã...' : 'Kích hoạt tài khoản CLB ngay'}
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
