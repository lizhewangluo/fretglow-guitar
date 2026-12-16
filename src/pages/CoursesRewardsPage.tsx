import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Coins,
  Copy,
  Gift,
  GraduationCap,
  MapPin,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { requestGuestAuth } from '../services/guestTrial';
import { compressPhotoForOcr } from '../services/apiBase';
import { IosSegmentedControl } from '../components/IosPrimitives';
import { registerBackInterceptor } from '../utils/navHistory';
import {
  cancelCourseOrder,
  createCourseOrder,
  fetchCourseCatalog,
  fetchMyReferralWallet,
  formatYuan,
  requestReferralPayout,
  submitOrderPaymentProof,
  type CourseItem,
  type CourseOrderItem,
  type PaymentConfig,
  type PayoutRequestItem,
  type ReferralWallet,
  type RewardLedgerItem,
} from '../services/commerceApi';

const CATEGORY_LABEL: Record<string, string> = {
  course: '吉他课程',
  vip: '全站 VIP',
  bundle: '买琴套餐',
};

const ORDER_STATUS_META: Record<string, { label: string; cls: string }> = {
  pending_pay: { label: '待扫码付款', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  submitted_proof: { label: '已付款 · 待老师核销', cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  paid: { label: '已收款 · 已开课', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  cancelled: { label: '已取消', cls: 'bg-slate-500/15 text-slate-500' },
  refunded: { label: '已退款', cls: 'bg-rose-500/15 text-rose-600' },
};

export const CoursesRewardsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refreshAuthUser } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const routeWantsRewards =
    location.pathname === '/rewards' || searchParams.get('tab') === 'rewards';
  const [tab, setTab] = useState<'courses' | 'rewards'>(routeWantsRewards ? 'rewards' : 'courses');

  useEffect(() => {
    setTab(location.pathname === '/rewards' || searchParams.get('tab') === 'rewards' ? 'rewards' : 'courses');
  }, [location.pathname, searchParams]);

  // Catalog state
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [entitlements, setEntitlements] = useState<{ course_id: string; order_no: string; granted_at: string }[]>([]);
  const [myOrders, setMyOrders] = useState<CourseOrderItem[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [userReferral, setUserReferral] = useState<{ inviteCode: string; referredByCode: string; hasReferrer: boolean } | null>(null);

  // Wallet state
  const [wallet, setWallet] = useState<ReferralWallet | null>(null);
  const [directReferrals, setDirectReferrals] = useState<{ user_id: string; display_name: string; created_at: string }[]>([]);
  const [referredOrders, setReferredOrders] = useState<Partial<CourseOrderItem>[]>([]);
  const [ledger, setLedger] = useState<RewardLedgerItem[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestItem[]>([]);

  // Checkout modal state
  const [checkoutCourse, setCheckoutCourse] = useState<CourseItem | null>(null);
  const [activeOrder, setActiveOrder] = useState<CourseOrderItem | null>(null);
  const [payChannel, setPayChannel] = useState<'manual_qr' | 'offline_store'>('manual_qr');
  const [refCodeInput, setRefCodeInput] = useState('');
  const [buyerContact, setBuyerContact] = useState(user.wechatId || user.phone || user.email || '');
  const [buyerNote, setBuyerNote] = useState('');
  const [proofPreview, setProofPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Payout form state
  const [payoutKind, setPayoutKind] = useState<'cash' | 'points'>('cash');
  const [payoutYuan, setPayoutYuan] = useState('');
  const [payoutPoints, setPayoutPoints] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'wechat' | 'alipay' | 'store'>('wechat');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [payoutLoading, setPayoutLoading] = useState(false);

  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const showToast = (ok: boolean, text: string) => {
    setToast({ ok, text });
    window.setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const cat = await fetchCourseCatalog();
      if (cat.ok) {
        setCourses(cat.courses);
        setEntitlements(cat.entitlements);
        setMyOrders(cat.myOrders);
        if (cat.paymentConfig) setPaymentConfig(cat.paymentConfig);
        if (cat.userReferral) setUserReferral(cat.userReferral);
      }
      if (user.loggedIn) {
        const wal = await fetchMyReferralWallet();
        if (wal.ok && wal.wallet) {
          setWallet(wal.wallet);
          setDirectReferrals(wal.directReferrals);
          setReferredOrders(wal.referredOrders);
          setLedger(wal.ledger);
          setPayouts(wal.payouts);
          setPayoutAccount((prev) => prev || wal.wallet?.payoutAccount || '');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user.loggedIn]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!checkoutCourse && !activeOrder) return;
    const closeCheckout = () => {
      if (!submitting) {
        setCheckoutCourse(null);
        setActiveOrder(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCheckout();
    };
    window.addEventListener('keydown', onKeyDown);
    const unregisterBack = registerBackInterceptor({
      labelZh: '关闭报名',
      labelEn: 'Close',
      onBack: closeCheckout,
    });
    return () => {
      unregisterBack();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [checkoutCourse, activeOrder, submitting]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    showToast(true, `已复制${label}`);
  };

  const openCheckout = (course: CourseItem) => {
    if (!user.loggedIn) {
      requestGuestAuth('请先 10 秒免费 QQ 邮箱注册登录，即可 0 抽成直购课程并锁定专属推荐返佣资格。');
      return;
    }
    setCheckoutCourse(course);
    setActiveOrder(null);
    setPayChannel('manual_qr');
    setBuyerContact(user.wechatId || user.phone || user.email || '');
    setBuyerNote('');
    setProofPreview('');
    setRefCodeInput(userReferral?.referredByCode || '');
  };

  const openExistingOrderPay = (order: CourseOrderItem) => {
    const matched = courses.find((c) => c.id === order.course_id) || null;
    setCheckoutCourse(matched);
    setActiveOrder(order);
    setPayChannel(order.payment_channel === 'offline_store' ? 'offline_store' : 'manual_qr');
    setBuyerContact(order.buyer_contact || user.wechatId || user.email || '');
    setBuyerNote(order.buyer_note || '');
    setProofPreview('');
  };

  const handleCreateOrder = async () => {
    if (!checkoutCourse) return;
    setSubmitting(true);
    try {
      const res = await createCourseOrder({
        courseId: checkoutCourse.id,
        paymentChannel: payChannel,
        buyerContact: buyerContact.trim(),
        buyerNote: buyerNote.trim(),
        refCode: userReferral?.hasReferrer ? undefined : refCodeInput.trim().toUpperCase() || undefined,
      });
      if (res.ok && res.order) {
        setActiveOrder(res.order);
        await loadAll();
        showToast(true, `订单 ${res.order.order_no} 已创建，请扫码直付后点击确认`);
      } else {
        showToast(false, res.error || '创建订单失败');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleProofUpload = async (file?: File | null) => {
    if (!file) return;
    try {
      const compressed = await compressPhotoForOcr(file, 960, 0.72, 260_000);
      setProofPreview(compressed.dataUrl);
    } catch {
      showToast(false, '读取付款截图失败，请换一张图片');
    }
  };

  const handleSubmitProof = async () => {
    if (!activeOrder) return;
    setSubmitting(true);
    try {
      const res = await submitOrderPaymentProof({
        orderNo: activeOrder.order_no,
        buyerContact: buyerContact.trim(),
        buyerNote: buyerNote.trim(),
        paymentProofUrl: proofPreview || undefined,
      });
      if (res.ok) {
        setCheckoutCourse(null);
        setActiveOrder(null);
        await loadAll();
        await refreshAuthUser();
        showToast(true, '已提交付款通知！冯老师在后台核对收款后即刻为您开课');
      } else {
        showToast(false, res.error || '提交付款凭证失败');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (orderNo: string) => {
    if (!window.confirm(`确定取消待付款订单 ${orderNo} 吗？`)) return;
    const res = await cancelCourseOrder(orderNo);
    if (res.ok) {
      await loadAll();
      showToast(true, `已取消订单 ${orderNo}`);
    } else {
      showToast(false, res.error || '取消失败');
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.loggedIn) {
      requestGuestAuth('请先登录您的佳茵账号，即可查看返佣钱包与发起提现申请。');
      return;
    }
    if (!payoutAccount.trim()) {
      showToast(false, '请填写收款微信号/手机号或核销备注');
      return;
    }
    setPayoutLoading(true);
    try {
      if (payoutKind === 'cash') {
        const cents = Math.round((Number(payoutYuan) || 0) * 100);
        const res = await requestReferralPayout({
          kind: 'cash',
          amountCents: cents,
          payoutMethod,
          payoutAccount: payoutAccount.trim(),
        });
        if (res.ok) {
          setPayoutYuan('');
          await loadAll();
          await refreshAuthUser();
          showToast(true, '提现申请已提交！冯老师核对后 0 手续费微信直接转账给您');
        } else {
          showToast(false, res.error || '提现申请失败');
        }
      } else {
        const pts = Math.round(Number(payoutPoints) || 0);
        const res = await requestReferralPayout({
          kind: 'points',
          pointsAmount: pts,
          payoutMethod: 'store',
          payoutAccount: payoutAccount.trim(),
        });
        if (res.ok) {
          setPayoutPoints('');
          await loadAll();
          await refreshAuthUser();
          showToast(true, '积分兑换申请已提交！老师确认后可抵扣学费或到店领配件');
        } else {
          showToast(false, res.error || '积分兑换失败');
        }
      }
    } finally {
      setPayoutLoading(false);
    }
  };

  const ownedCourseIds = new Set(entitlements.map((e) => e.course_id));
  const myInviteUrl = wallet?.referralUrl || (user.inviteCode ? `https://app.031988.xyz/?ref=${encodeURIComponent(user.inviteCode)}` : '');

  return (
    <div className="space-y-4 pb-8">
      {/* Page Title & Mode Switch */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
            {tab === 'courses' ? '佳茵选课中心' : '推荐赚抽成 & 积分'}
          </h1>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            0 平台扣率直付给冯老师 · 推荐好友买课自动拿现金抽成或积分抵学费
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          aria-label="刷新数据"
          className="w-10 h-10 rounded-full bg-[var(--bg-soft)] flex items-center justify-center text-[var(--text-secondary)] active:scale-95 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <IosSegmentedControl
        value={tab}
        onChange={(next) => {
          setTab(next);
          setSearchParams(next === 'rewards' ? { tab: 'rewards' } : {});
        }}
        options={[
          { value: 'courses', label: '精品课程（0 扣率）' },
          { value: 'rewards', label: '推荐抽成与积分' },
        ]}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-[calc(52px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-[65] max-w-md w-[calc(100%-32px)] rounded-[12px] px-3.5 py-2.5 text-[13px] font-semibold flex items-center gap-2 shadow-lg border ${
            toast.ok
              ? 'bg-[var(--bg-card)] text-[var(--color-ok)] border-[var(--color-ok)]/30'
              : 'bg-[var(--bg-card)] text-[var(--accent)] border-[var(--accent)]/30'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: ZERO-FEE COURSE CATALOG & BUYER ORDERS                     */}
      {/* ================================================================= */}
      {tab === 'courses' && (
        <div className="space-y-4">
          {/* Interactive Self-Paced 42-Lesson Curriculum Entry */}
          <button
            type="button"
            onClick={() => navigate('/training')}
            className="w-full text-left ios-group p-4 flex items-center gap-3.5 bg-gradient-to-r from-[#007AFF]/10 via-[#5856D6]/8 to-transparent border border-[#007AFF]/20 active:opacity-80 transition-opacity"
          >
            <span className="w-11 h-11 rounded-[13px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white inline-flex items-center justify-center shrink-0 shadow-xs">
              <GraduationCap className="w-6 h-6" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                佳茵在线互动教程 · 42 关从零学起
              </div>
              <div className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                民谣四套课（27 关）+ 电吉他实战（15 关）· 6 线 TAB 与实弹引擎
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#007AFF] shrink-0" />
          </button>

          {/* Zero-fee & Referral Trust Banner */}
          <div className="ios-group p-4 bg-gradient-to-br from-[#FA2D48]/8 to-[#FF9500]/8 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
                <ShieldCheck className="w-4 h-4 text-[#34C759]" />
                佳茵乐器直营 · 0 第三方平台抽佣
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#34C759]/15 text-[#248A3D] dark:text-[#4ade80]">
                费率 0%
              </span>
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
              扫码直付或到店核销，资金不经过第三方平台扣点；把你的专属链接发给朋友买课，老师确认收款后你自动获得<strong>现金抽成 + 积分</strong>（严格一级直推）。
            </p>
            {myInviteUrl && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void copyText(myInviteUrl, '专属推荐买课链接')}
                  className="h-10 px-3.5 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-bold inline-flex items-center gap-1.5 active:opacity-80"
                >
                  <Share2 className="w-4 h-4" /> 复制我的推荐买课链接
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('rewards');
                    setSearchParams({ tab: 'rewards' });
                  }}
                  className="h-10 px-3.5 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[13px] font-semibold inline-flex items-center gap-1.5"
                >
                  <Wallet className="w-4 h-4 text-[#FF9500]" /> 我的收益：{formatYuan(wallet?.commissionBalanceCents || 0)} · {wallet?.pointsBalance || 0} 分
                </button>
              </div>
            )}
          </div>

          {/* Courses List */}
          <div className="space-y-3">
            {courses.map((course) => {
              const owned = ownedCourseIds.has(course.id);
              const commText =
                course.commissionType === 'fixed'
                  ? `固定抽成 ${formatYuan(course.commissionFixedCents)}`
                  : `抽成 ${(course.commissionRateBp / 100).toFixed(0)}%（约 ${formatYuan(course.estimatedCommissionCents)}）`;

              return (
                <div key={course.id} className="ios-group p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[var(--bg-soft)] text-[var(--text-secondary)]">
                          {CATEGORY_LABEL[course.category] || '精选课程'}
                        </span>
                        {course.coverBadge && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[var(--accent-soft)] text-[var(--accent)]">
                            {course.coverBadge}
                          </span>
                        )}
                        {course.grantsPro && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            赠全站 VIP
                          </span>
                        )}
                      </div>
                      <h2 className="text-[16.5px] font-bold text-[var(--text-primary)] leading-snug">
                        {course.title}
                      </h2>
                      {course.subtitle && (
                        <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{course.subtitle}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[20px] font-black text-[var(--accent)] tabular-nums">
                        {formatYuan(course.priceCents)}
                      </div>
                      {course.originalPriceCents > course.priceCents && (
                        <div className="text-[11.5px] text-[var(--text-muted)] line-through tabular-nums">
                          {formatYuan(course.originalPriceCents)}
                        </div>
                      )}
                    </div>
                  </div>

                  {course.description && (
                    <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">{course.description}</p>
                  )}

                  {/* Referrer Reward Highlight Strip */}
                  {(course.estimatedCommissionCents > 0 || course.rewardPoints > 0) && (
                    <div className="rounded-[10px] bg-amber-500/10 border border-amber-500/20 px-3 py-2 flex items-center justify-between gap-2 text-[12px]">
                      <span className="text-amber-800 dark:text-amber-200 font-semibold inline-flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 shrink-0" />
                        推荐好友买这门课：{commText}
                        {course.rewardPoints > 0 ? ` + ${course.rewardPoints} 积分` : ''}
                      </span>
                      {myInviteUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(
                              `推荐你学佳茵乐器《${course.title}》，点击链接注册报名：${myInviteUrl}`,
                              '带课程介绍的推荐文案'
                            )
                          }
                          className="text-[11.5px] font-bold text-[#007AFF] shrink-0 py-1 px-2 rounded-md bg-[var(--bg-card)]"
                        >
                          分享赚佣
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11.5px] text-[var(--text-muted)]">
                      {course.buyerPoints > 0 ? `自购也赠 ${course.buyerPoints} 积分 · ` : ''}
                      已有 {course.salesCount} 人报名
                    </span>
                    {owned ? (
                      <span className="h-10 px-4 rounded-[10px] bg-[#34C759]/15 text-[#248A3D] dark:text-[#4ade80] text-[13px] font-bold inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> 已开通权限
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openCheckout(course)}
                        className="h-10 px-4 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:opacity-80"
                      >
                        <ShoppingBag className="w-4 h-4 shrink-0" /> 立即报名
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {!loading && courses.length === 0 && (
              <div className="ios-group p-8 text-center text-[13px] text-[var(--text-muted)]">
                老师暂未上架公开课程，请稍后再来看。
              </div>
            )}
          </div>

          {/* My Orders */}
          {myOrders.length > 0 && (
            <section className="space-y-2 pt-2">
              <div className="ios-section-header">我的报名订单（{myOrders.length}）</div>
              <div className="ios-group divide-y divide-[var(--ios-separator)]">
                {myOrders.map((ord) => {
                  const st = ORDER_STATUS_META[ord.status] || { label: ord.status, cls: 'bg-[var(--bg-soft)]' };
                  return (
                    <div key={ord.order_no} className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-[var(--text-primary)] truncate">
                            {ord.course_title}
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] font-mono mt-0.5">
                            单号 {ord.order_no} · {ord.created_at.slice(0, 16).replace('T', ' ')}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[15px] font-extrabold text-[var(--text-primary)]">
                            {formatYuan(ord.amount_cents)}
                          </div>
                          <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                      </div>
                      {ord.teacher_note && (
                        <div className="text-[12px] text-[var(--text-secondary)] bg-[var(--bg-soft)] rounded-lg px-2.5 py-1.5">
                          老师备注：{ord.teacher_note}
                        </div>
                      )}
                      {(ord.status === 'pending_pay' || ord.status === 'submitted_proof') && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => openExistingOrderPay(ord)}
                            className="h-9 px-3 rounded-[9px] bg-[#007AFF] text-white text-[12.5px] font-bold"
                          >
                            {ord.status === 'pending_pay' ? '去扫码付款 / 传凭证' : '补充付款截图'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCancelOrder(ord.order_no)}
                            className="h-9 px-3 rounded-[9px] bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[12.5px] font-semibold"
                          >
                            取消订单
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: 1-LEVEL REFERRAL EARNINGS, POINTS & PAYOUTS                */}
      {/* ================================================================= */}
      {tab === 'rewards' && (
        <div className="space-y-4">
          {!user.loggedIn && (
            <section className="ios-group p-4 bg-gradient-to-r from-[#FFF7ED] to-[#FEF3C7] dark:from-[#2A1F0E] dark:to-[#231B0E] border border-amber-500/30 flex items-center justify-between gap-3">
              <div className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">
                <strong>登录后领取您的专属推荐码</strong>，好友买课/买琴自动赚 10%~20% 现金返佣与积分。
              </div>
              <button
                type="button"
                onClick={() => requestGuestAuth('10 秒 QQ 邮箱注册登录，立即生成您的专属推荐链接与返佣钱包！')}
                className="shrink-0 px-3.5 h-9 rounded-full bg-[#D97706] text-white text-[12.5px] font-bold active:scale-95"
              >
                免费登录领取
              </button>
            </section>
          )}
          {/* Wallet KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="ios-group p-3.5">
              <div className="text-[11.5px] text-[var(--text-muted)] flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5 text-[#34C759]" /> 可提现现金抽成
              </div>
              <div className="text-[24px] font-black text-[#248A3D] dark:text-[#4ade80] tabular-nums mt-1">
                {formatYuan(wallet?.commissionBalanceCents || 0)}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                累计已赚 {formatYuan(wallet?.totalCommissionCents || 0)} · 已提现 {formatYuan(wallet?.withdrawnCommissionCents || 0)}
              </div>
            </div>
            <div className="ios-group p-3.5">
              <div className="text-[11.5px] text-[var(--text-muted)] flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-[#FF9500]" /> 可用积分（抵学费/配件）
              </div>
              <div className="text-[24px] font-black text-[#D97706] dark:text-[#fbbf24] tabular-nums mt-1">
                {wallet?.pointsBalance || 0} <span className="text-[13px] font-bold">分</span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                累计获得 {wallet?.totalPointsEarned || 0} 分 · 已直推 {wallet?.invitedCount || 0} 位好友
              </div>
            </div>
          </div>

          {/* Personal Referral Link Card */}
          <section className="ios-group p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[15px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[var(--accent)]" /> 我的专属推荐码
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-mono text-[14px] font-black tracking-wider">
                {wallet?.inviteCode || user.inviteCode || '—'}
              </span>
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
              发下方链接给朋友注册，即<strong>永久绑定为您的一级直推好友</strong>。只要好友后续在佳茵报名买课、买琴或开 VIP，老师确认收款瞬间，抽成现金与积分自动打入您的账户！
            </p>
            {myInviteUrl && (
              <div className="rounded-[10px] bg-[var(--bg-soft)] px-3 py-2 text-[12px] font-mono text-[var(--text-secondary)] break-all">
                {myInviteUrl}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!user.loggedIn) {
                    requestGuestAuth('请先 10 秒 QQ 邮箱注册登录，即可生成并复制您的专属推荐买课链接！');
                    return;
                  }
                  void copyText(myInviteUrl, '专属推荐买课链接');
                }}
                className="h-11 rounded-[12px] bg-[var(--accent)] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 active:opacity-80"
              >
                <Copy className="w-4 h-4" /> 复制推广链接
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!user.loggedIn) {
                    requestGuestAuth('请先 10 秒 QQ 邮箱注册登录，即可生成带您专属推荐码的朋友圈文案！');
                    return;
                  }
                  void copyText(
                    `我在佳茵乐器用《指板光》练吉他特别好用，还送冯老师免费验琴！点我的链接注册报名还能领福利：${myInviteUrl}（推荐码 ${wallet?.inviteCode || user.inviteCode || ''}）`,
                    '朋友圈推荐文案'
                  );
                }}
                className="h-11 rounded-[12px] bg-[#007AFF]/12 text-[#007AFF] text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 active:opacity-80"
              >
                <Share2 className="w-4 h-4" /> 复制朋友圈文案
              </button>
            </div>
          </section>

          {/* Payout / Points Redemption Form */}
          <section className="ios-group p-4 space-y-3">
            <div className="text-[15px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-[var(--accent)]" /> 申请提现 / 积分抵扣
            </div>
            <IosSegmentedControl
              size="sm"
              value={payoutKind}
              onChange={(v) => setPayoutKind(v)}
              options={[
                { value: 'cash', label: '现金提现（0 费率）' },
                { value: 'points', label: '积分抵学费 / 配件' },
              ]}
            />
            <form onSubmit={(e) => void handleRequestPayout(e)} className="space-y-3">
              {payoutKind === 'cash' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11.5px] font-semibold text-[var(--text-muted)] block mb-1">
                      提现金额（元，满 ¥10 起）
                    </label>
                    <input
                      type="number"
                      min={10}
                      step="0.01"
                      value={payoutYuan}
                      onChange={(e) => setPayoutYuan(e.target.value)}
                      placeholder={`最多 ${((wallet?.commissionBalanceCents || 0) / 100).toFixed(2)}`}
                      className="w-full h-11 px-3 ios-search-field text-[14.5px]"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] font-semibold text-[var(--text-muted)] block mb-1">
                      收款方式
                    </label>
                    <select
                      value={payoutMethod}
                      onChange={(e) => setPayoutMethod(e.target.value as 'wechat' | 'alipay' | 'store')}
                      className="w-full h-11 px-3 ios-search-field text-[14px]"
                    >
                      <option value="wechat">微信转账（0 费率）</option>
                      <option value="alipay">支付宝转账</option>
                      <option value="store">到店现金/抵学费</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-[11.5px] font-semibold text-[var(--text-muted)] block mb-1">
                    兑换积分数（满 50 分起，当前可用 {wallet?.pointsBalance || 0} 分）
                  </label>
                  <input
                    type="number"
                    min={50}
                    step={10}
                    value={payoutPoints}
                    onChange={(e) => setPayoutPoints(e.target.value)}
                    placeholder="例如：100"
                    className="w-full h-11 px-3 ios-search-field text-[14.5px]"
                  />
                </div>
              )}

              <div>
                <label className="text-[11.5px] font-semibold text-[var(--text-muted)] block mb-1">
                  {payoutKind === 'cash' ? '收款微信号 / 支付宝账号 / 手机号' : '想兑换什么（如：抵学费 / 换一套琴弦）+ 联系方式'}
                </label>
                <input
                  value={payoutAccount}
                  onChange={(e) => setPayoutAccount(e.target.value)}
                  placeholder={payoutKind === 'cash' ? '填微信号或手机号，老师核实后直接转' : '例：抵下月学费 / 换达达里奥琴弦，微信 xxx'}
                  className="w-full h-11 px-3 ios-search-field text-[14.5px]"
                />
              </div>

              <button
                type="submit"
                disabled={payoutLoading}
                className="w-full h-11 rounded-[12px] bg-[#34C759] text-white text-[14.5px] font-bold active:opacity-80 disabled:opacity-50"
              >
                {payoutLoading ? '提交中…' : payoutKind === 'cash' ? '申请 0 手续费提现' : '提交积分兑换申请'}
              </button>
            </form>
          </section>

          {/* Direct Referrals & Referred Orders */}
          <section className="ios-group p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[14.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#007AFF]" /> 我直推的好友（{directReferrals.length}）与成交订单（{referredOrders.length}）
              </span>
            </div>
            {referredOrders.length > 0 ? (
              <div className="divide-y divide-[var(--ios-separator)]">
                {referredOrders.map((o) => {
                  const st = ORDER_STATUS_META[o.status || ''] || { label: o.status || '', cls: 'bg-[var(--bg-soft)]' };
                  return (
                    <div key={o.order_no} className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--text-primary)] truncate">
                          {o.buyer_name || '好友'} · {o.course_title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          订单额 {formatYuan(o.amount_cents || 0)} · {(o.created_at || '').slice(0, 10)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-[#248A3D] dark:text-[#4ade80]">
                          +{formatYuan(o.commission_cents || 0)} / +{o.reward_points || 0}分
                        </div>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[12.5px] text-[var(--text-muted)] py-2">
                {directReferrals.length > 0
                  ? `已有 ${directReferrals.length} 位好友通过您的链接注册，TA 们报名任意课程后抽成会自动显示在这里！`
                  : '还没有直推好友成交记录，快把专属链接发给想学吉他的朋友或家长群吧！'}
              </p>
            )}
          </section>

          {/* Payout History & Ledger */}
          {(payouts.length > 0 || ledger.length > 0) && (
            <section className="ios-group p-4 space-y-2.5">
              <div className="text-[14.5px] font-bold text-[var(--text-primary)]">收益明细与提现记录</div>
              {payouts.map((p) => (
                <div key={p.id} className="rounded-[10px] bg-[var(--bg-soft)] px-3 py-2 flex items-center justify-between gap-2 text-[12px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-primary)]">
                      {p.kind === 'cash' ? `申请提现 ${formatYuan(p.amount_cents)}` : `积分兑换 ${p.points_amount} 分`}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {p.payout_account} · {p.created_at.slice(0, 16).replace('T', ' ')}
                    </div>
                    {p.teacher_note && <div className="text-[11px] text-[#007AFF]">老师回复：{p.teacher_note}</div>}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${
                      p.status === 'paid'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : p.status === 'rejected'
                          ? 'bg-rose-500/15 text-rose-600'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {p.status === 'paid' ? '已打款/核销' : p.status === 'rejected' ? '已退回' : '待审核'}
                  </span>
                </div>
              ))}
              <div className="divide-y divide-[var(--ios-separator)] pt-1">
                {ledger.slice(0, 15).map((item) => (
                  <div key={item.id} className="py-2 flex items-center justify-between gap-2 text-[12px]">
                    <div className="min-w-0">
                      <div className="text-[var(--text-primary)] font-medium truncate">{item.note}</div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">
                        {item.created_at.slice(0, 16).replace('T', ' ')}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono font-bold">
                      {item.amount_cents !== 0 && (
                        <div className={item.amount_cents > 0 ? 'text-[#248A3D] dark:text-[#4ade80]' : 'text-[var(--text-muted)]'}>
                          {item.amount_cents > 0 ? '+' : ''}{formatYuan(item.amount_cents)}
                        </div>
                      )}
                      {item.points_delta !== 0 && (
                        <div className={item.points_delta > 0 ? 'text-[#D97706] dark:text-[#fbbf24]' : 'text-[var(--text-muted)]'}>
                          {item.points_delta > 0 ? '+' : ''}{item.points_delta}分
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* ZERO-FEE CHECKOUT & PAYMENT PROOF MODAL                           */}
      {/* ================================================================= */}
      {(checkoutCourse || activeOrder) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-checkout-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setCheckoutCourse(null);
              setActiveOrder(null);
            }
          }}
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-[22px] sm:rounded-[20px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 space-y-4 safe-bottom">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 id="course-checkout-title" className="text-[17px] font-bold text-[var(--text-primary)]">
                  {activeOrder
                    ? activeOrder.payment_channel === 'offline_store'
                      ? '第 2 步：到店核销凭证'
                      : '第 2 步：0 扣率扫码付款'
                    : '第 1 步：确认报名信息'}
                </h3>
                <p className="text-[12px] text-[var(--text-muted)]">
                  {activeOrder?.course_title || checkoutCourse?.title}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setCheckoutCourse(null);
                  setActiveOrder(null);
                }}
                aria-label="关闭弹窗"
                className="w-9 h-9 rounded-full bg-[var(--bg-soft)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!activeOrder && checkoutCourse ? (
              <div className="space-y-3">
                <div className="rounded-[12px] bg-[var(--bg-soft)] p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[12px] text-[var(--text-muted)]">实付金额（0 平台扣率）</div>
                    <div className="text-[22px] font-black text-[var(--accent)] tabular-nums">
                      {formatYuan(checkoutCourse.priceCents)}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#34C759]/15 text-[#248A3D] dark:text-[#4ade80]">
                    资金直达冯老师
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPayChannel('manual_qr')}
                    className={`h-11 rounded-[12px] text-[13px] font-bold border ${
                      payChannel === 'manual_qr'
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                        : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-secondary)]'
                    }`}
                  >
                    微信/支付宝扫码直付
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayChannel('offline_store')}
                    className={`h-11 rounded-[12px] text-[13px] font-bold border ${
                      payChannel === 'offline_store'
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                        : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-secondary)]'
                    }`}
                  >
                    临城门店到店付款
                  </button>
                </div>

                <div>
                  <label className="text-[12px] font-semibold text-[var(--text-muted)] block mb-1">
                    您的微信号或手机号（方便老师拉群/排课）
                  </label>
                  <input
                    value={buyerContact}
                    onChange={(e) => setBuyerContact(e.target.value)}
                    placeholder="填手机号或微信号"
                    className="w-full h-11 px-3 ios-search-field text-[14.5px]"
                  />
                </div>

                {!userReferral?.hasReferrer ? (
                  <div>
                    <label className="text-[12px] font-semibold text-[var(--text-muted)] block mb-1">
                      朋友推荐码（选填，填写后奖励自动计入推荐人）
                    </label>
                    <input
                      value={refCodeInput}
                      onChange={(e) => setRefCodeInput(e.target.value.toUpperCase())}
                      placeholder="例如：JY8K2P（没有可留空）"
                      className="w-full h-11 px-3 ios-search-field text-[14.5px] font-mono uppercase"
                    />
                  </div>
                ) : (
                  <div className="rounded-[10px] bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700 dark:text-emerald-300 font-semibold">
                    ✓ 已绑定推荐人邀请码 <span className="font-mono">{userReferral.referredByCode}</span>，开课后自动发放推荐奖励
                  </div>
                )}

                <div>
                  <label className="text-[12px] font-semibold text-[var(--text-muted)] block mb-1">
                    备注（选填，如孩子年龄/方便上课时间）
                  </label>
                  <input
                    value={buyerNote}
                    onChange={(e) => setBuyerNote(e.target.value)}
                    placeholder="例：周末上午方便上课，零基础"
                    className="w-full h-11 px-3 ios-search-field text-[14px]"
                  />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCreateOrder()}
                  className="w-full h-12 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-bold active:opacity-80 disabled:opacity-50"
                >
                  {submitting ? '正在生成订单…' : `生成 0 扣率订单（${formatYuan(checkoutCourse.priceCents)}）`}
                </button>
              </div>
            ) : (
              activeOrder && (
                <div className="space-y-3.5">
                  <div className="rounded-[12px] bg-[var(--bg-soft)] p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[var(--text-muted)]">订单号</div>
                      <div className="text-[14px] font-mono font-bold text-[var(--text-primary)]">
                        {activeOrder.order_no}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-[var(--text-muted)]">应付金额（0 扣率）</div>
                      <div className="text-[19px] font-black text-[var(--accent)]">
                        {formatYuan(activeOrder.amount_cents)}
                      </div>
                    </div>
                  </div>

                  {/* Step 2 Content: Offline Store Slip OR Zero-Fee Online QR */}
                  {activeOrder.payment_channel === 'offline_store' ? (
                    <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-soft)]/50 p-4 space-y-2.5 text-[12.5px]">
                      <div className="font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[var(--accent)]" />
                        临城门店到店付款核销
                      </div>
                      <p className="text-[var(--text-secondary)] leading-relaxed">
                        订单已同步至冯老师后台。到店出示上方订单号{' '}
                        <strong className="font-readout text-[var(--text-primary)]">{activeOrder.order_no}</strong>{' '}
                        现场付款即可即时开通课程权限与推荐奖励。
                      </p>
                      <button
                        type="button"
                        onClick={() => void copyText(paymentConfig?.wechatId || 'Flining1990', '冯老师微信号')}
                        className="h-9 px-3 rounded-[9px] bg-[var(--color-ok-soft)] text-[var(--color-ok)] text-[12px] font-semibold inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> 复制冯老师微信号：{paymentConfig?.wechatId || 'Flining1990'}
                      </button>
                    </div>
                  ) : (
                  <div className="rounded-[14px] border border-[var(--border-subtle)] p-3.5 text-center space-y-2.5">
                    <div className="text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-[#07C160]" />
                      {paymentConfig?.payQrWechatUrl || paymentConfig?.payQrAlipayUrl
                        ? '长按或扫码直付给冯老师（0 平台手续费）'
                        : '扫码加冯老师微信直接转账（0 平台手续费）'}
                    </div>
                    <div className="flex items-center justify-center gap-3 flex-wrap">
                      {paymentConfig?.payQrWechatUrl ? (
                        <div className="space-y-1">
                          <img
                            src={paymentConfig.payQrWechatUrl}
                            alt="微信收款码"
                            className="w-40 h-40 object-contain rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 mx-auto"
                          />
                          <div className="text-[11.5px] font-bold text-[#07C160]">微信收款码</div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <img
                            src={paymentConfig?.contactQrUrl || '/wechat-qr.webp'}
                            alt="冯老师微信二维码"
                            className="w-40 h-40 object-contain rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 mx-auto"
                          />
                          <div className="text-[11.5px] font-bold text-[#07C160]">冯老师微信（{paymentConfig?.wechatId || 'Flining1990'}）</div>
                        </div>
                      )}
                      {paymentConfig?.payQrAlipayUrl && (
                        <div className="space-y-1">
                          <img
                            src={paymentConfig.payQrAlipayUrl}
                            alt="支付宝收款码"
                            className="w-40 h-40 object-contain rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 mx-auto"
                          />
                          <div className="text-[11.5px] font-bold text-[#1677FF]">支付宝收款码</div>
                        </div>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                      {paymentConfig?.payNoticeZh || '转账时可备注订单号后 4 位，或直接加冯老师微信转账后点下方确认。'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyText(paymentConfig?.wechatId || 'Flining1990', '冯老师微信号')}
                      className="h-9 px-3 rounded-[9px] bg-[#07C160]/12 text-[#07C160] text-[12px] font-bold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> 复制冯老师微信号：{paymentConfig?.wechatId || 'Flining1990'}
                    </button>
                  </div>
                  )}

                  {/* Optional Transfer Screenshot (online QR only) */}
                  {activeOrder.payment_channel !== 'offline_store' && (
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-semibold text-[var(--text-muted)] block">
                      上传付款截图（选填，上传后老师核销更快）
                    </label>
                    <label className="w-full h-11 rounded-[12px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-soft)] flex items-center justify-center gap-2 text-[13px] font-semibold text-[var(--text-secondary)] cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {proofPreview ? '已选择截图（点此更换）' : '从相册选择转账截图'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleProofUpload(e.target.files?.[0])}
                      />
                    </label>
                    {proofPreview && (
                      <img src={proofPreview} alt="付款凭证预览" className="max-h-36 rounded-xl mx-auto border border-[var(--border-subtle)]" />
                    )}
                  </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmitProof()}
                    className="w-full h-12 rounded-[12px] bg-[var(--color-ok)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {submitting
                      ? '提交中…'
                      : activeOrder.payment_channel === 'offline_store'
                        ? '已记下订单号，通知老师备课'
                        : '我已完成付款，通知老师开课'}
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
