import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  Edit3,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Moon,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS } from '../data/songs';
import { compressPhotoForOcr } from '../services/apiBase';
import {
  createHomeworkAssignment,
  deleteHomeworkAssignment,
  fetchBookingsAdmin,
  fetchHomeworkList,
  fetchStoreSettings,
  fetchStudentRosterAdmin,
  saveStoreSettings,
  updateBookingStatus,
  type CloudBookingItem,
  type CloudHomeworkItem,
  type CloudStudentSummary,
  type StoreSettings,
} from '../services/cloudApi';
import {
  adminSetUserFriend,
  adminUpdateGrowthPolicy,
  fetchGrowthAdmin,
  type GrowthAdminStats,
  type GrowthPolicyAdmin,
  type PublicUnifiedUser,
} from '../services/unifiedAuth';
import {
  adminCancelOrRefundOrder,
  adminConfirmCourseOrder,
  adminProcessPayoutRequest,
  adminToggleCourseStatus,
  adminUpsertCourse,
  changeTeacherPassword,
  checkTeacherSession,
  fetchCommerceAdmin,
  formatYuan,
  loginTeacherWithEmailCode,
  loginTeacherWithPassword,
  logoutTeacherSession,
  sendTeacherOwnerEmailCode,
  type CommerceAdminSummary,
  type CourseItem,
  type CourseOrderItem,
  type PayoutRequestItem,
  type ReferrerRankItem,
} from '../services/commerceApi';

type AdminTab = 'orders' | 'courses' | 'payouts' | 'growth' | 'teaching' | 'settings';

const ORDER_STATUS_BADGE: Record<string, { text: string; cls: string }> = {
  submitted_proof: { text: '已付待核销', cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  pending_pay: { text: '待付款', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  paid: { text: '已收款开课', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  cancelled: { text: '已取消', cls: 'bg-slate-500/15 text-slate-500' },
  refunded: { text: '已退款', cls: 'bg-rose-500/15 text-rose-600' },
};

export const TeacherAdminPage: React.FC = () => {
  const { theme, toggleTheme, refreshStoreSettings, refreshHomework } = useApp();

  // Auth state
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [needsPasswordChange, setNeedsPasswordChange] = useState(false);
  const [hasEmailBackup, setHasEmailBackup] = useState(false);
  const [ownerEmailMasked, setOwnerEmailMasked] = useState('');
  const [loginMode, setLoginMode] = useState<'password' | 'email'>('password');
  const [pwdInput, setPwdInput] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [codeCooldown, setCodeCooldown] = useState(0);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Navigation & global feedback
  const [tab, setTab] = useState<AdminTab>('orders');
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Commerce & Referral state
  const [summary, setSummary] = useState<CommerceAdminSummary | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [orders, setOrders] = useState<CourseOrderItem[]>([]);
  const [orderFilter, setOrderFilter] = useState<'pending' | 'paid' | 'all'>('pending');
  const [payouts, setPayouts] = useState<PayoutRequestItem[]>([]);
  const [referrers, setReferrers] = useState<ReferrerRankItem[]>([]);
  const [proofLightbox, setProofLightbox] = useState<string | null>(null);

  // Course editor form
  const [editCourseId, setEditCourseId] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cSubtitle, setCSubtitle] = useState('');
  const [cCategory, setCCategory] = useState<'course' | 'vip' | 'bundle'>('course');
  const [cBadge, setCBadge] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cPriceYuan, setCPriceYuan] = useState('99');
  const [cOrigYuan, setCOrigYuan] = useState('199');
  const [cGrantsPro, setCGrantsPro] = useState(true);
  const [cCommType, setCCommType] = useState<'percent' | 'fixed'>('percent');
  const [cCommRatePct, setCCommRatePct] = useState('10');
  const [cCommFixedYuan, setCCommFixedYuan] = useState('50');
  const [cRewardPts, setCRewardPts] = useState('100');
  const [cBuyerPts, setCBuyerPts] = useState('50');
  const [cSort, setCSort] = useState('50');
  const [savingCourse, setSavingCourse] = useState(false);

  // Growth / Friends state
  const [growthUsers, setGrowthUsers] = useState<PublicUnifiedUser[]>([]);
  const [growthStats, setGrowthStats] = useState<GrowthAdminStats | null>(null);
  const [growthFilter, setGrowthFilter] = useState<'all' | 'pending' | 'friends' | 'ambassadors'>('all');
  const [passcodesInput, setPasscodesInput] = useState('');
  const [dailyFreeRevives, setDailyFreeRevives] = useState(2);
  const [referralBonusDays, setReferralBonusDays] = useState(3);
  const [ambassadorThreshold, setAmbassadorThreshold] = useState(3);
  const [shareUnlocksUnlimited, setShareUnlocksUnlimited] = useState(true);
  const [savingGrowthPolicy, setSavingGrowthPolicy] = useState(false);

  // Teaching (Homework, Roster, Bookings) state
  const [homeworkList, setHomeworkList] = useState<CloudHomeworkItem[]>([]);
  const [students, setStudents] = useState<CloudStudentSummary[]>([]);
  const [bookings, setBookings] = useState<CloudBookingItem[]>([]);
  const [hwClassCode, setHwClassCode] = useState('JIAYIN2026');
  const [hwTitle, setHwTitle] = useState('');
  const [hwSongId, setHwSongId] = useState('canon-c');
  const [hwBpm, setHwBpm] = useState(72);
  const [hwDueDate, setHwDueDate] = useState('本周日');
  const [hwNote, setHwNote] = useState('每天慢练 10 分钟，重点盯住第 1 弦清晰不打品');
  const [publishingHw, setPublishingHw] = useState(false);

  // Store & Security state
  const [storeForm, setStoreForm] = useState<StoreSettings | null>(null);
  const [savingStore, setSavingStore] = useState(false);
  const [newAdminPwd, setNewAdminPwd] = useState('');
  const [confirmAdminPwd, setConfirmAdminPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const showBanner = (ok: boolean, text: string) => {
    setBanner({ ok, text });
    window.setTimeout(() => setBanner((prev) => (prev?.text === text ? null : prev)), 4500);
  };

  useEffect(() => {
    if (codeCooldown <= 0) return;
    const id = window.setInterval(() => setCodeCooldown((p) => (p <= 1 ? 0 : p - 1)), 1000);
    return () => window.clearInterval(id);
  }, [codeCooldown]);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [com, gr, hw, st, bk, store] = await Promise.all([
        fetchCommerceAdmin(),
        fetchGrowthAdmin(''),
        fetchHomeworkList('ALL', ''),
        fetchStudentRosterAdmin(''),
        fetchBookingsAdmin(''),
        fetchStoreSettings(),
      ]);

      if (!com.ok && com.error?.includes('登录')) {
        setAuthed(false);
        return;
      }

      if (com.ok) {
        if (com.summary) setSummary(com.summary);
        setCourses(com.courses);
        setOrders(com.orders);
        setPayouts(com.payouts);
        setReferrers(com.referrers);
      }
      if (gr.ok) {
        setGrowthUsers(gr.users);
        if (gr.stats) setGrowthStats(gr.stats);
        if (gr.policy) {
          setPasscodesInput(gr.policy.friendPasscodes.join(','));
          setDailyFreeRevives(gr.policy.dailyFreeRevives);
          setReferralBonusDays(gr.policy.referralBonusDays);
          setAmbassadorThreshold(gr.policy.ambassadorThreshold);
          setShareUnlocksUnlimited(gr.policy.shareUnlocksDailyUnlimited);
        }
      }
      setHomeworkList(hw);
      if (st.ok) setStudents(st.students);
      if (bk.ok) setBookings(bk.items);
      if (store) setStoreForm(store);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void checkTeacherSession().then((res) => {
      if (!active) return;
      setAuthed(res.authenticated);
      setNeedsPasswordChange(res.needsPasswordChange);
      setHasEmailBackup(res.hasEmailBackup);
      setOwnerEmailMasked(res.ownerEmailMasked);
      setCheckingAuth(false);
      if (res.authenticated) {
        void loadAllAdminData();
      }
    });
    return () => {
      active = false;
    };
  }, [loadAllAdminData]);

  // Auth handlers
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdInput.trim()) return;
    setAuthBusy(true);
    setAuthMsg(null);
    try {
      const res = await loginTeacherWithPassword(pwdInput.trim());
      if (res.ok) {
        setAuthed(true);
        setNeedsPasswordChange(Boolean(res.needsPasswordChange));
        setPwdInput('');
        void loadAllAdminData();
      } else {
        setAuthMsg({ ok: false, text: res.error || '密码不正确' });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendOwnerCode = async () => {
    setAuthBusy(true);
    setAuthMsg(null);
    try {
      const res = await sendTeacherOwnerEmailCode();
      if (res.ok) {
        setCodeCooldown(res.cooldownSec || 60);
        setAuthMsg({ ok: true, text: res.message || '验证码已发送至校长邮箱' });
      } else {
        if (res.cooldownSec) setCodeCooldown(res.cooldownSec);
        setAuthMsg({ ok: false, text: res.error || '发送失败' });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailCodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailCode.replace(/\D/g, '').length !== 6) {
      setAuthMsg({ ok: false, text: '请输入 6 位数字验证码' });
      return;
    }
    setAuthBusy(true);
    setAuthMsg(null);
    try {
      const res = await loginTeacherWithEmailCode(emailCode.trim());
      if (res.ok) {
        setAuthed(true);
        setNeedsPasswordChange(Boolean(res.needsPasswordChange));
        setEmailCode('');
        void loadAllAdminData();
      } else {
        setAuthMsg({ ok: false, text: res.error || '验证码错误' });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutTeacherSession();
    setAuthed(false);
    setSummary(null);
    setOrders([]);
    setPayouts([]);
  };

  // Commerce handlers
  const handleConfirmOrder = async (order: CourseOrderItem) => {
    const confirmText = order.referrer_user_id
      ? `确认已收到「${order.buyer_name}」实付款 ${formatYuan(order.amount_cents)}（0 扣率）？\n确认后将自动开课，并给推荐人（${order.referrer_invite_code}）入账 ${formatYuan(order.commission_cents)} 抽成 + ${order.reward_points} 积分！`
      : `确认已收到「${order.buyer_name}」实付款 ${formatYuan(order.amount_cents)}（0 扣率）并为其开通课程权限？`;
    if (!window.confirm(confirmText)) return;
    const res = await adminConfirmCourseOrder(order.order_no, '老师已确认收款并开课');
    if (res.ok) {
      showBanner(true, `订单 ${order.order_no} 已核销开课！${res.commissionCents ? `推荐人自动入账 ${formatYuan(res.commissionCents)} + ${res.rewardPoints || 0} 积分` : ''}`);
      await loadAllAdminData();
    } else {
      showBanner(false, res.error || '确认收款失败');
    }
  };

  const handleCancelOrRefund = async (order: CourseOrderItem) => {
    const label = order.status === 'paid' ? '退款并冲回推荐奖励' : '取消该订单';
    if (!window.confirm(`确定要对订单 ${order.order_no} 执行「${label}」吗？`)) return;
    const res = await adminCancelOrRefundOrder(order.order_no, order.status === 'paid' ? '老师后台办理退款' : '老师取消未付款订单');
    if (res.ok) {
      showBanner(true, `订单 ${order.order_no} 已更新`);
      await loadAllAdminData();
    } else {
      showBanner(false, res.error || '操作失败');
    }
  };

  const resetCourseForm = () => {
    setEditCourseId('');
    setCTitle('');
    setCSubtitle('');
    setCCategory('course');
    setCBadge('');
    setCDesc('');
    setCPriceYuan('99');
    setCOrigYuan('199');
    setCGrantsPro(true);
    setCCommType('percent');
    setCCommRatePct('10');
    setCCommFixedYuan('50');
    setCRewardPts('100');
    setCBuyerPts('50');
    setCSort('50');
  };

  const startEditCourse = (c: CourseItem) => {
    setEditCourseId(c.id);
    setCTitle(c.title);
    setCSubtitle(c.subtitle);
    setCCategory(c.category);
    setCBadge(c.coverBadge);
    setCDesc(c.description);
    setCPriceYuan(String(c.priceCents / 100));
    setCOrigYuan(String(c.originalPriceCents / 100));
    setCGrantsPro(c.grantsPro);
    setCCommType(c.commissionType);
    setCCommRatePct(String(c.commissionRateBp / 100));
    setCCommFixedYuan(String(c.commissionFixedCents / 100));
    setCRewardPts(String(c.rewardPoints));
    setCBuyerPts(String(c.buyerPoints));
    setCSort(String(c.sortOrder));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim()) return;
    setSavingCourse(true);
    try {
      const res = await adminUpsertCourse({
        id: editCourseId || undefined,
        title: cTitle.trim(),
        subtitle: cSubtitle.trim(),
        category: cCategory,
        coverBadge: cBadge.trim(),
        description: cDesc.trim(),
        priceCents: Math.round((Number(cPriceYuan) || 0) * 100),
        originalPriceCents: Math.round((Number(cOrigYuan) || 0) * 100),
        grantsPro: cGrantsPro,
        grantsFriend: true,
        commissionType: cCommType,
        commissionRateBp: Math.round((Number(cCommRatePct) || 0) * 100),
        commissionFixedCents: Math.round((Number(cCommFixedYuan) || 0) * 100),
        rewardPoints: Math.round(Number(cRewardPts) || 0),
        buyerPoints: Math.round(Number(cBuyerPts) || 0),
        sortOrder: Math.round(Number(cSort) || 50),
        status: 'active',
      });
      if (res.ok) {
        showBanner(true, editCourseId ? '课程已更新' : '新课程已上架（0 扣率生效）');
        resetCourseForm();
        await loadAllAdminData();
      } else {
        showBanner(false, res.error || '保存课程失败');
      }
    } finally {
      setSavingCourse(false);
    }
  };

  const handleProcessPayout = async (p: PayoutRequestItem, decision: 'paid' | 'rejected') => {
    const desc =
      p.kind === 'cash'
        ? `向「${p.user_name}」（${p.payout_account}）打款 ${formatYuan(p.amount_cents)}`
        : `核销「${p.user_name}」的 ${p.points_amount} 积分兑换`;
    const msg = decision === 'paid' ? `确认已完成：${desc}？` : `确认驳回该申请并将余额退回给「${p.user_name}」？`;
    if (!window.confirm(msg)) return;
    const res = await adminProcessPayoutRequest(
      p.id,
      decision,
      decision === 'paid' ? '冯老师已核实并完成发放' : '请核对收款账号后重新提交'
    );
    if (res.ok) {
      showBanner(true, decision === 'paid' ? '已标记完成发放' : '已驳回并退回余额');
      await loadAllAdminData();
    } else {
      showBanner(false, res.error || '处理失败');
    }
  };

  // Growth / Teaching / Store / Security handlers
  const handleToggleFriend = async (u: PublicUnifiedUser, nextFriend: boolean) => {
    const res = await adminSetUserFriend('', u.userId, nextFriend);
    if (res.ok) {
      showBanner(true, nextFriend ? `已通过「${u.displayName}」好友认证` : `已取消「${u.displayName}」好友认证`);
      await loadAllAdminData();
    } else {
      showBanner(false, res.error || '操作失败');
    }
  };

  const handleSaveGrowthPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGrowthPolicy(true);
    try {
      const codes = passcodesInput
        .split(/[,，\s]+/)
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
      const res = await adminUpdateGrowthPolicy('', {
        friendPasscodes: codes,
        dailyFreeRevives,
        shareUnlocksDailyUnlimited: shareUnlocksUnlimited,
        referralBonusDays,
        ambassadorThreshold,
      });
      if (res.ok) {
        showBanner(true, '裂变策略已保存生效');
        await loadAllAdminData();
      } else {
        showBanner(false, res.error || '保存失败');
      }
    } finally {
      setSavingGrowthPolicy(false);
    }
  };

  const handlePublishHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    setPublishingHw(true);
    try {
      const song = CURATED_SONGS.find((s) => s.id === hwSongId) || CURATED_SONGS[0];
      const res = await createHomeworkAssignment('', {
        classCode: hwClassCode.trim().toUpperCase() || 'JIAYIN2026',
        title: hwTitle.trim(),
        songId: song.id,
        songKey: song.key,
        targetBpm: hwBpm,
        noteZh: hwNote.trim(),
        dueDate: hwDueDate.trim() || '本周日',
        chords: song.sections.flatMap((sec) => sec.measures).slice(0, 8).map((m) => m.chord),
      });
      if (res.ok) {
        setHwTitle('');
        showBanner(true, '新作业已发布到学员曲谱库');
        await loadAllAdminData();
        void refreshHomework();
      } else {
        showBanner(false, res.error || '发布失败');
      }
    } finally {
      setPublishingHw(false);
    }
  };

  const handleDeleteHomework = async (id: string, title: string) => {
    if (!window.confirm(`确定删除作业「${title}」吗？`)) return;
    const res = await deleteHomeworkAssignment('', id);
    if (res.ok) {
      showBanner(true, '作业已删除');
      await loadAllAdminData();
      void refreshHomework();
    } else {
      showBanner(false, res.error || '删除失败');
    }
  };

  const handleStoreQrUpload = async (field: 'qr_image_data_url' | 'pay_qr_wechat_data_url' | 'pay_qr_alipay_data_url', file?: File | null) => {
    if (!file || !storeForm) return;
    try {
      const compressed = await compressPhotoForOcr(file, 720, 0.8, 220_000);
      setStoreForm({ ...storeForm, [field]: compressed.dataUrl });
      showBanner(true, '二维码已载入预览，请点击下方「保存门店与收款码设置」生效');
    } catch {
      showBanner(false, '图片读取失败');
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeForm) return;
    setSavingStore(true);
    try {
      const res = await saveStoreSettings('', storeForm);
      if (res.ok) {
        showBanner(true, '门店信息与 0 扣率收款码已同步上线！');
        void refreshStoreSettings();
      } else {
        showBanner(false, res.error || '保存失败');
      }
    } finally {
      setSavingStore(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPwd.trim().length < 6) {
      showBanner(false, '新密码至少需要 6 位字符');
      return;
    }
    if (newAdminPwd !== confirmAdminPwd) {
      showBanner(false, '两次输入的新密码不一致');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await changeTeacherPassword(newAdminPwd.trim());
      if (res.ok) {
        setNewAdminPwd('');
        setConfirmAdminPwd('');
        setNeedsPasswordChange(false);
        showBanner(true, res.message || '管理员密码已加密更新');
      } else {
        showBanner(false, res.error || '修改密码失败');
      }
    } finally {
      setSavingPwd(false);
    }
  };

  // =========================================================================
  // STANDALONE LOGIN GATE (NO STUDENT NAVIGATION, NO DEFAULT PIN LEAK)
  // =========================================================================
  if (checkingAuth) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-page)] flex items-center justify-center px-4 text-[14px] text-[var(--text-muted)]">
        正在校验老师独立后台会话…
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-[16px] bg-[#1C1C1E] dark:bg-[var(--accent)] text-white flex items-center justify-center shadow-lg">
              <Shield className="w-7 h-7" />
            </div>
            <h1 className="text-[22px] font-bold tracking-tight">佳茵乐器 · 老师独立后台</h1>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              0 扣率课程营收核销 · 一级推荐抽成结算 · 教研与学员管理
            </p>
          </div>

          <section className="ios-group p-5 space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[10px] bg-[var(--bg-soft)]">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('password');
                  setAuthMsg(null);
                }}
                className={`h-9 rounded-[8px] text-[13px] font-bold transition ${
                  loginMode === 'password'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                管理员密码登录
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('email');
                  setAuthMsg(null);
                }}
                className={`h-9 rounded-[8px] text-[13px] font-bold transition ${
                  loginMode === 'email'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                校长邮箱验证码
              </button>
            </div>

            {loginMode === 'password' ? (
              <form onSubmit={(e) => void handlePasswordLogin(e)} className="space-y-3">
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={pwdInput}
                    onChange={(e) => setPwdInput(e.target.value)}
                    placeholder="请输入老师专属管理密码"
                    autoComplete="current-password"
                    className="w-full h-11 pl-10 pr-3.5 ios-search-field text-[15px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-bold active:opacity-80 disabled:opacity-50"
                >
                  {authBusy ? '验证中…' : '进入独立管理后台'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleEmailCodeLogin(e)} className="space-y-3">
                <div className="rounded-[10px] bg-[var(--bg-soft)] px-3 py-2 text-[12px] text-[var(--text-secondary)] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#007AFF] shrink-0" />
                  <span>仅向校长绑定邮箱 <strong>{ownerEmailMasked || '已配置邮箱'}</strong> 发送一次性登录码</span>
                </div>
                <div className="flex gap-2">
                  <input
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    placeholder="6 位邮箱验证码"
                    className="flex-1 min-w-0 h-11 px-3.5 ios-search-field text-[15px] font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={authBusy || codeCooldown > 0 || !hasEmailBackup}
                    onClick={() => void handleSendOwnerCode()}
                    className="px-3.5 h-11 rounded-[10px] bg-[#007AFF]/12 text-[#007AFF] text-[13px] font-bold shrink-0 disabled:opacity-50"
                  >
                    {codeCooldown > 0 ? `${codeCooldown}s` : '发验证码'}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full h-11 rounded-[12px] bg-[#007AFF] text-white text-[15px] font-bold active:opacity-80 disabled:opacity-50"
                >
                  {authBusy ? '验证中…' : '验证码安全登录'}
                </button>
              </form>
            )}

            {authMsg && (
              <p className={`text-[12.5px] font-semibold text-center ${authMsg.ok ? 'text-[#248A3D]' : 'text-[#FF3B30]'}`}>
                {authMsg.text}
              </p>
            )}
          </section>

          <p className="text-center text-[11.5px] text-[var(--text-muted)]">
            此后台仅限佳茵乐器教研与经营管理者内部访问 · 连续输错 5 次自动锁定 15 分钟
          </p>
        </div>
      </div>
    );
  }

  // Filtered lists
  const visibleOrders = orders.filter((o) => {
    if (orderFilter === 'pending') return o.status === 'submitted_proof' || o.status === 'pending_pay';
    if (orderFilter === 'paid') return o.status === 'paid';
    return true;
  });

  const filteredGrowthUsers = growthUsers.filter((u) => {
    if (growthFilter === 'pending') return u.friendStatus === 'pending' && !u.isFriend;
    if (growthFilter === 'friends') return u.isFriend;
    if (growthFilter === 'ambassadors') return u.reviveStatus.isAmbassador;
    return true;
  });

  const tabs: { id: AdminTab; label: string; badge?: number }[] = [
    { id: 'orders', label: '营收核销', badge: summary?.pendingOrdersCount || 0 },
    { id: 'courses', label: '课程管理' },
    { id: 'payouts', label: '分销提现', badge: summary?.pendingPayoutsCount || 0 },
    { id: 'growth', label: '好友裂变', badge: growthStats?.pendingCount || 0 },
    { id: 'teaching', label: '作业/预约' },
    { id: 'settings', label: '收款码/安全' },
  ];

  // =========================================================================
  // STANDALONE AUTHENTICATED TEACHER ADMIN SHELL
  // =========================================================================
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-page)] text-[var(--text-primary)] pb-12">
      {/* Dedicated Standalone Admin Header */}
      <header className="sticky top-0 z-30 ios-nav-glass safe-top">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[10px] bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-bold truncate">佳茵乐器 · 老师独立后台</div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                0 平台扣率营收中心 · 独立安全会话
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              aria-label="刷新数据"
              className="w-9 h-9 rounded-full bg-[var(--bg-soft)] flex items-center justify-center text-[var(--text-secondary)]"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="切换明暗主题"
              className="w-9 h-9 rounded-full bg-[var(--bg-soft)] flex items-center justify-center text-[var(--text-secondary)]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="h-9 px-3 rounded-full bg-[var(--bg-soft)] text-[12.5px] font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" /> 退出
            </button>
          </div>
        </div>

        {/* Scrollable Admin Navigation Bar */}
        <div className="max-w-5xl mx-auto px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-9 px-3.5 rounded-full text-[13px] font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition shrink-0 ${
                tab === item.id
                  ? 'bg-[var(--accent)] text-white shadow-sm'
                  : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
              }`}
            >
              <span>{item.label}</span>
              {Boolean(item.badge && item.badge > 0) && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-black leading-none ${
                    tab === item.id ? 'bg-white/25 text-white' : 'bg-[var(--accent)] text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-4">
        {/* Default Password Rotation Security Warning */}
        {needsPasswordChange && (
          <div className="rounded-[14px] bg-amber-500/15 border border-amber-500/35 p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2 text-[12.5px] text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>安全提醒：</strong>您当前仍在使用初始口令登录。建议立即前往「收款码/安全」设置您的专属管理员密码，设置后旧口令立刻作废！
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="h-8 px-3 rounded-lg bg-amber-600 text-white text-[12px] font-bold shrink-0"
            >
              立即改密码
            </button>
          </div>
        )}

        {banner && (
          <div
            className={`rounded-[12px] px-4 py-2.5 text-[13px] font-semibold flex items-center gap-2 ${
              banner.ok
                ? 'bg-[#34C759]/15 text-[#1f7a36] dark:text-[#4ade80]'
                : 'bg-[#FF3B30]/15 text-[#c81e1e] dark:text-[#f87171]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{banner.text}</span>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 1: ZERO-FEE REVENUE & ORDER CONFIRMATION                    */}
        {/* =============================================================== */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">0 扣率实收总额</div>
                <div className="text-[22px] font-black text-[#248A3D] dark:text-[#4ade80] tabular-nums mt-0.5">
                  {formatYuan(summary?.netRevenueCents || 0)}
                </div>
                <div className="text-[11px] text-[#248A3D] dark:text-[#4ade80] font-semibold">
                  平台扣率 ¥0 · {summary?.paidOrdersCount || 0} 笔成交
                </div>
              </div>
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">待核销订单</div>
                <div className="text-[22px] font-black text-[#007AFF] tabular-nums mt-0.5">
                  {summary?.pendingOrdersCount || 0}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  含 {summary?.submittedProofCount || 0} 笔已传付款凭证
                </div>
              </div>
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">已产生推荐抽成</div>
                <div className="text-[22px] font-black text-[#D97706] dark:text-[#fbbf24] tabular-nums mt-0.5">
                  {formatYuan(summary?.totalCommissionCents || 0)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  已发放 {summary?.totalPointsIssued || 0} 推荐积分
                </div>
              </div>
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">待处理提现/兑换</div>
                <div className="text-[22px] font-black text-[var(--accent)] tabular-nums mt-0.5">
                  {summary?.pendingPayoutsCount || 0}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  待转现金 {formatYuan(summary?.pendingPayoutCashCents || 0)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex gap-1.5">
                {(
                  [
                    ['pending', `待核销 (${summary?.pendingOrdersCount || 0})`],
                    ['paid', `已收款 (${summary?.paidOrdersCount || 0})`],
                    ['all', `全部 (${orders.length})`],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setOrderFilter(k)}
                    className={`h-8 px-3 rounded-full text-[12px] font-bold ${
                      orderFilter === k
                        ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <a
                href="/courses"
                target="_blank"
                rel="noreferrer"
                className="text-[12px] font-semibold text-[#007AFF] inline-flex items-center gap-1"
              >
                预览学员选课页 <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="space-y-2.5">
              {visibleOrders.map((ord) => {
                const st = ORDER_STATUS_BADGE[ord.status] || { text: ord.status, cls: 'bg-[var(--bg-soft)]' };
                return (
                  <div key={ord.order_no} className="ios-group p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${st.cls}`}>{st.text}</span>
                          <span className="font-mono text-[12px] text-[var(--text-muted)]">{ord.order_no}</span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {ord.created_at.slice(0, 16).replace('T', ' ')}
                          </span>
                        </div>
                        <div className="text-[15.5px] font-bold text-[var(--text-primary)]">{ord.course_title}</div>
                        <div className="text-[12.5px] text-[var(--text-secondary)]">
                          买家：<strong>{ord.buyer_name || '学员'}</strong> · 联系：{ord.buyer_contact || '未填'} ·{' '}
                          {ord.payment_channel === 'offline_store' ? '到店付款' : '0 扣率扫码直付'}
                        </div>
                        {ord.buyer_note && (
                          <div className="text-[12px] text-[var(--text-muted)]">买家备注：{ord.buyer_note}</div>
                        )}
                        {ord.referrer_user_id && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/12 text-amber-800 dark:text-amber-200 text-[12px] font-semibold">
                            <Award className="w-3.5 h-3.5" />
                            推荐人码 <span className="font-mono">{ord.referrer_invite_code}</span> · 核销自动返佣{' '}
                            {formatYuan(ord.commission_cents)} + {ord.reward_points} 积分
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[19px] font-black text-[var(--accent)] tabular-nums">
                          {formatYuan(ord.amount_cents)}
                        </div>
                        <div className="text-[11px] text-[#248A3D] dark:text-[#4ade80] font-semibold">扣率 ¥0</div>
                      </div>
                    </div>

                    {ord.payment_proof_url && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setProofLightbox(ord.payment_proof_url || null)}
                          className="inline-flex items-center gap-2 p-1.5 pr-3 rounded-xl bg-[var(--bg-soft)] text-[12px] font-semibold text-[#007AFF]"
                        >
                          <img src={ord.payment_proof_url} alt="付款截图" className="w-12 h-12 rounded-lg object-cover" />
                          点击放大查看付款截图
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {(ord.status === 'pending_pay' || ord.status === 'submitted_proof') && (
                        <button
                          type="button"
                          onClick={() => void handleConfirmOrder(ord)}
                          className="h-10 px-4 rounded-[10px] bg-[#34C759] text-white text-[13px] font-bold inline-flex items-center gap-1.5 active:opacity-80"
                        >
                          <CheckCircle2 className="w-4 h-4" /> 确认已收款并开课（自动分佣）
                        </button>
                      )}
                      {(ord.status === 'pending_pay' || ord.status === 'submitted_proof' || ord.status === 'paid') && (
                        <button
                          type="button"
                          onClick={() => void handleCancelOrRefund(ord)}
                          className="h-10 px-3.5 rounded-[10px] bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[12.5px] font-semibold"
                        >
                          {ord.status === 'paid' ? '办理退款（冲回分佣）' : '取消订单'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {visibleOrders.length === 0 && (
                <div className="ios-group p-8 text-center text-[13px] text-[var(--text-muted)]">
                  当前筛选下暂无订单记录。
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 2: COURSES & COMMISSION RULES MANAGER                       */}
        {/* =============================================================== */}
        {tab === 'courses' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <form onSubmit={(e) => void handleSaveCourse(e)} className="lg:col-span-2 ios-group p-4 space-y-3 h-fit">
              <div className="flex items-center justify-between">
                <h2 className="text-[15.5px] font-bold inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-[var(--accent)]" />
                  {editCourseId ? '编辑课程与分佣规则' : '上架新课程 / 买琴套餐'}
                </h2>
                {editCourseId && (
                  <button type="button" onClick={resetCourseForm} className="text-[12px] text-[#007AFF] font-semibold">
                    取消编辑
                  </button>
                )}
              </div>

              <input
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                placeholder="课程名称（如：暑假民谣吉他 12 节进阶班）"
                className="w-full h-10 px-3 ios-search-field text-[14px]"
                required
              />
              <input
                value={cSubtitle}
                onChange={(e) => setCSubtitle(e.target.value)}
                placeholder="一句话卖点（副标题）"
                className="w-full h-10 px-3 ios-search-field text-[13.5px]"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value as 'course' | 'vip' | 'bundle')}
                  className="h-10 px-3 ios-search-field text-[13.5px]"
                >
                  <option value="course">吉他课程</option>
                  <option value="vip">全站 VIP</option>
                  <option value="bundle">买琴送课套餐</option>
                </select>
                <input
                  value={cBadge}
                  onChange={(e) => setCBadge(e.target.value)}
                  placeholder="角标（如：镇店爆款）"
                  className="h-10 px-3 ios-search-field text-[13.5px]"
                />
              </div>

              <textarea
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                rows={2}
                placeholder="课程详情介绍..."
                className="w-full p-3 ios-search-field text-[13px]"
              />

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-[var(--text-muted)] block mb-1">售价（元）</label>
                  <input type="number" step="0.01" min={0} value={cPriceYuan} onChange={(e) => setCPriceYuan(e.target.value)} className="w-full h-10 px-2.5 ios-search-field text-[14px] font-bold" />
                </div>
                <div>
                  <label className="text-[11px] text-[var(--text-muted)] block mb-1">划线原价</label>
                  <input type="number" step="0.01" min={0} value={cOrigYuan} onChange={(e) => setCOrigYuan(e.target.value)} className="w-full h-10 px-2.5 ios-search-field text-[14px]" />
                </div>
                <div>
                  <label className="text-[11px] text-[var(--text-muted)] block mb-1">排序（越小越前）</label>
                  <input type="number" min={1} value={cSort} onChange={(e) => setCSort(e.target.value)} className="w-full h-10 px-2.5 ios-search-field text-[14px]" />
                </div>
              </div>

              <div className="rounded-[12px] bg-amber-500/10 border border-amber-500/20 p-3 space-y-2.5">
                <div className="text-[12.5px] font-bold text-amber-800 dark:text-amber-200">
                  一级推荐奖励规则（仅直推生效）
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={cCommType}
                    onChange={(e) => setCCommType(e.target.value as 'percent' | 'fixed')}
                    className="h-9 px-2.5 ios-search-field text-[13px]"
                  >
                    <option value="percent">按成交比例抽成 (%)</option>
                    <option value="fixed">按固定金额返现 (¥)</option>
                  </select>
                  {cCommType === 'percent' ? (
                    <input
                      type="number"
                      min={0}
                      max={50}
                      step="0.5"
                      value={cCommRatePct}
                      onChange={(e) => setCCommRatePct(e.target.value)}
                      placeholder="抽成比例 %"
                      className="h-9 px-2.5 ios-search-field text-[13.5px] font-bold"
                    />
                  ) : (
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={cCommFixedYuan}
                      onChange={(e) => setCCommFixedYuan(e.target.value)}
                      placeholder="固定返佣 元"
                      className="h-9 px-2.5 ios-search-field text-[13.5px] font-bold"
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-[var(--text-muted)] block mb-0.5">推荐人得积分</label>
                    <input type="number" min={0} value={cRewardPts} onChange={(e) => setCRewardPts(e.target.value)} className="w-full h-9 px-2.5 ios-search-field text-[13px]" />
                  </div>
                  <div>
                    <label className="text-[11px] text-[var(--text-muted)] block mb-0.5">买家自购赠积分</label>
                    <input type="number" min={0} value={cBuyerPts} onChange={(e) => setCBuyerPts(e.target.value)} className="w-full h-9 px-2.5 ios-search-field text-[13px]" />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-[13px] font-medium cursor-pointer">
                <input type="checkbox" checked={cGrantsPro} onChange={(e) => setCGrantsPro(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
                确认收款后自动开通《指板光》全站 VIP
              </label>

              <button
                type="submit"
                disabled={savingCourse}
                className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {savingCourse ? '保存中…' : editCourseId ? '保存修改' : '发布上架课程'}
              </button>
            </form>

            <div className="lg:col-span-3 space-y-2.5">
              {courses.map((c) => (
                <div key={c.id} className={`ios-group p-4 space-y-2 ${c.status === 'archived' ? 'opacity-60' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[15px] font-bold">{c.title}</span>
                        {c.status === 'archived' && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-500/20 text-slate-500">已下架</span>
                        )}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-0.5">{c.subtitle}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[17px] font-black text-[var(--accent)]">{formatYuan(c.priceCents)}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">已售 {c.salesCount}</div>
                    </div>
                  </div>
                  <div className="text-[12px] text-amber-800 dark:text-amber-200 bg-amber-500/10 rounded-lg px-2.5 py-1.5">
                    直推返佣：
                    {c.commissionType === 'fixed'
                      ? `固定 ${formatYuan(c.commissionFixedCents)}`
                      : `${(c.commissionRateBp / 100).toFixed(1)}%（约 ${formatYuan(c.estimatedCommissionCents)}）`}
                    {c.rewardPoints > 0 ? ` + ${c.rewardPoints} 积分` : ''}
                    {c.grantsPro ? ' · 含全站 VIP' : ''}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => startEditCourse(c)}
                      className="h-9 px-3 rounded-[9px] bg-[#007AFF]/12 text-[#007AFF] text-[12.5px] font-bold inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> 编辑
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = c.status === 'active' ? 'archived' : 'active';
                        const r = await adminToggleCourseStatus(c.id, next);
                        if (r.ok) {
                          showBanner(true, next === 'active' ? '已重新上架' : '已下架该课程');
                          await loadAllAdminData();
                        }
                      }}
                      className="h-9 px-3 rounded-[9px] bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[12.5px] font-semibold"
                    >
                      {c.status === 'active' ? '下架' : '重新上架'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 3: PAYOUTS APPROVAL & REFERRER LEADERBOARD                  */}
        {/* =============================================================== */}
        {tab === 'payouts' && (
          <div className="space-y-4">
            <section className="space-y-2.5">
              <h2 className="text-[15.5px] font-bold inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#34C759]" /> 提现与积分兑换审批（{payouts.length}）
              </h2>
              {payouts.map((p) => (
                <div key={p.id} className="ios-group p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          p.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : p.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-600'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {p.status === 'paid' ? '已打款/核销' : p.status === 'rejected' ? '已驳回退回' : '待审核打款'}
                      </span>
                      <span className="font-bold text-[14.5px]">{p.user_name || '推荐人'}</span>
                      <span className="text-[11.5px] text-[var(--text-muted)]">{p.created_at.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <div className="text-[13px] font-semibold">
                      {p.kind === 'cash' ? (
                        <span className="text-[#248A3D] dark:text-[#4ade80]">现金提现 {formatYuan(p.amount_cents)}（{p.payout_method === 'alipay' ? '支付宝' : p.payout_method === 'store' ? '到店' : '微信转账'}）</span>
                      ) : (
                        <span className="text-[#D97706] dark:text-[#fbbf24]">积分兑换 {p.points_amount} 分</span>
                      )}
                    </div>
                    <div className="text-[12.5px] text-[var(--text-secondary)]">收款/核销账号：{p.payout_account}</div>
                  </div>
                  {p.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleProcessPayout(p, 'paid')}
                        className="h-9 px-3.5 rounded-[10px] bg-[#34C759] text-white text-[12.5px] font-bold"
                      >
                        标记已打款/核销
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleProcessPayout(p, 'rejected')}
                        className="h-9 px-3 rounded-[10px] bg-rose-500/12 text-rose-600 text-[12.5px] font-bold"
                      >
                        驳回退回
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {payouts.length === 0 && (
                <div className="ios-group p-6 text-center text-[13px] text-[var(--text-muted)]">
                  暂无提现或积分兑换申请。
                </div>
              )}
            </section>

            <section className="space-y-2.5">
              <h2 className="text-[15.5px] font-bold inline-flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-[#FF9500]" /> 推广员一级分销业绩榜（{referrers.length}）
              </h2>
              <div className="ios-group divide-y divide-[var(--ios-separator)]">
                {referrers.map((r) => (
                  <div key={r.user_id} className="p-3.5 flex items-center justify-between gap-2 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="font-bold text-[14px] truncate">
                        {r.display_name} <span className="font-mono text-[11.5px] text-[var(--accent)]">({r.invite_code})</span>
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                        直推 {r.invited_count} 人 · {r.wechat_id || r.email || '已认证账号'}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-bold text-[#248A3D] dark:text-[#4ade80]">
                        累计抽成 {formatYuan(r.total_commission_cents)}（待提 {formatYuan(r.commission_balance_cents)}）
                      </div>
                      <div className="text-[11.5px] text-[#D97706] dark:text-[#fbbf24]">
                        可用积分 {r.points_balance} 分（累计 {r.total_points_earned} 分）
                      </div>
                    </div>
                  </div>
                ))}
                {referrers.length === 0 && (
                  <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">暂无推广员业绩数据。</div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 4: FRIENDS & WORD PK GROWTH POLICY                          */}
        {/* =============================================================== */}
        {tab === 'growth' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">统一注册账号</div>
                <div className="text-[22px] font-black">{growthStats?.totalUsers || 0}</div>
              </div>
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">已认证好友</div>
                <div className="text-[22px] font-black text-[#248A3D]">{growthStats?.friendCount || 0}</div>
              </div>
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">待审好友申请</div>
                <div className="text-[22px] font-black text-[#FF9500]">{growthStats?.pendingCount || 0}</div>
              </div>
              <div className="ios-group p-3.5">
                <div className="text-[11.5px] text-[var(--text-muted)]">推广大使</div>
                <div className="text-[22px] font-black text-[var(--accent)]">{growthStats?.ambassadorCount || 0}</div>
              </div>
            </div>

            <form onSubmit={(e) => void handleSaveGrowthPolicy(e)} className="ios-group p-4 space-y-3">
              <h2 className="text-[15px] font-bold">好友口令与《词海擂台》复活裂变政策</h2>
              <div>
                <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">
                  好友秒过口令列表（英文逗号分隔，不暴露在前端源码中）
                </label>
                <input
                  value={passcodesInput}
                  onChange={(e) => setPasscodesInput(e.target.value)}
                  placeholder="从云端加载中..."
                  className="w-full h-10 px-3 ios-search-field text-[13.5px] font-mono"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-[var(--text-muted)] block mb-1">好友每日免费复活</label>
                  <input type="number" min={0} max={20} value={dailyFreeRevives} onChange={(e) => setDailyFreeRevives(Number(e.target.value))} className="w-full h-10 px-3 ios-search-field text-[14px]" />
                </div>
                <div>
                  <label className="text-[11px] text-[var(--text-muted)] block mb-1">拉新赠免分享(天)</label>
                  <input type="number" min={1} max={30} value={referralBonusDays} onChange={(e) => setReferralBonusDays(Number(e.target.value))} className="w-full h-10 px-3 ios-search-field text-[14px]" />
                </div>
                <div>
                  <label className="text-[11px] text-[var(--text-muted)] block mb-1">推广大使门槛(人)</label>
                  <input type="number" min={1} max={20} value={ambassadorThreshold} onChange={(e) => setAmbassadorThreshold(Number(e.target.value))} className="w-full h-10 px-3 ios-search-field text-[14px]" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={shareUnlocksUnlimited} onChange={(e) => setShareUnlocksUnlimited(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
                好友用完免费复活后，转发专属海报解锁当日无限复活
              </label>
              <button type="submit" disabled={savingGrowthPolicy} className="h-10 px-5 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-bold">
                {savingGrowthPolicy ? '保存中…' : '保存裂变策略'}
              </button>
            </form>

            <div className="flex gap-1.5 flex-wrap">
              {(
                [
                  ['all', `全部 (${growthUsers.length})`],
                  ['pending', `待审批 (${growthStats?.pendingCount || 0})`],
                  ['friends', `已认证 (${growthStats?.friendCount || 0})`],
                  ['ambassadors', `大使 (${growthStats?.ambassadorCount || 0})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setGrowthFilter(k)}
                  className={`h-8 px-3 rounded-full text-[12px] font-bold ${
                    growthFilter === k
                      ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                      : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="ios-group divide-y divide-[var(--ios-separator)]">
              {filteredGrowthUsers.map((u) => (
                <div key={u.userId} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold flex items-center gap-2 flex-wrap">
                      <span>{u.displayName}</span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">{u.inviteCode}</span>
                      {u.isPro && <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold">VIP</span>}
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      {u.email || u.phoneMasked || '—'} · 微信：{u.friendAppliedWechat || u.wechatId || '未填'} · 已邀 {u.invitedCount} 人
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleFriend(u, !u.isFriend)}
                    className={`h-9 px-3 rounded-[9px] text-[12.5px] font-bold inline-flex items-center gap-1 ${
                      u.isFriend
                        ? 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                        : 'bg-[#34C759] text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {u.isFriend ? '撤销好友' : '通过好友'}
                  </button>
                </div>
              ))}
              {filteredGrowthUsers.length === 0 && (
                <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">该筛选下暂无账号。</div>
              )}
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 5: HOMEWORK, STUDENT ROSTER & STORE BOOKINGS                */}
        {/* =============================================================== */}
        {tab === 'teaching' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-4">
              <form onSubmit={(e) => void handlePublishHomework(e)} className="ios-group p-4 space-y-3">
                <h2 className="text-[15px] font-bold inline-flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[var(--accent)]" /> 发布班级练琴作业
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <input value={hwClassCode} onChange={(e) => setHwClassCode(e.target.value.toUpperCase())} placeholder="班级口令" className="h-10 px-3 ios-search-field text-[13.5px] font-mono" />
                  <input value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} placeholder="截止日期" className="h-10 px-3 ios-search-field text-[13.5px]" />
                </div>
                <input value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} placeholder="作业标题（如：第 3 课《卡农》慢速分解）" className="w-full h-10 px-3 ios-search-field text-[14px]" required />
                <div className="grid grid-cols-3 gap-2">
                  <select value={hwSongId} onChange={(e) => setHwSongId(e.target.value)} className="col-span-2 h-10 px-3 ios-search-field text-[13.5px]">
                    {CURATED_SONGS.slice(0, 40).map((s) => (
                      <option key={s.id} value={s.id}>{s.title}（{s.key} 调）</option>
                    ))}
                  </select>
                  <input type="number" min={40} max={180} value={hwBpm} onChange={(e) => setHwBpm(Number(e.target.value))} placeholder="目标 BPM" className="h-10 px-3 ios-search-field text-[13.5px]" />
                </div>
                <input value={hwNote} onChange={(e) => setHwNote(e.target.value)} placeholder="老师练琴要点提示" className="w-full h-10 px-3 ios-search-field text-[13.5px]" />
                <button type="submit" disabled={publishingHw} className="w-full h-10 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-bold">
                  {publishingHw ? '发布中…' : '发布云端作业'}
                </button>
              </form>

              <section className="ios-group divide-y divide-[var(--ios-separator)]">
                <div className="p-3.5 text-[14px] font-bold">已发布作业（{homeworkList.length}）</div>
                {homeworkList.map((hw) => (
                  <div key={hw.id} className="p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold truncate">
                        [{hw.classCode}] {hw.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">
                        {hw.songKey} 调 · {hw.targetBpm} BPM · 截止 {hw.dueDate}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteHomework(hw.id, hw.title)}
                      aria-label="删除作业"
                      className="w-9 h-9 rounded-lg bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {homeworkList.length === 0 && (
                  <div className="p-5 text-center text-[12.5px] text-[var(--text-muted)]">暂无云端作业</div>
                )}
              </section>
            </div>

            <div className="space-y-4">
              <section className="ios-group divide-y divide-[var(--ios-separator)]">
                <div className="p-3.5 text-[14px] font-bold inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#007AFF]" /> 门店预约与验琴线索（{bookings.length}）
                </div>
                {bookings.map((b) => (
                  <div key={b.id} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[13.5px] font-bold">{b.service_label}</div>
                        <div className="text-[12px] text-[var(--text-secondary)]">
                          联系：{b.contact} · 备注：{b.student_note}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">{b.created_at.slice(0, 16).replace('T', ' ')}</div>
                      </div>
                      <select
                        value={b.status}
                        onChange={async (e) => {
                          const ok = await updateBookingStatus('', b.id, e.target.value as 'pending' | 'contacted' | 'done');
                          if (ok) await loadAllAdminData();
                        }}
                        className="h-8 px-2 rounded-lg bg-[var(--bg-soft)] text-[12px] font-bold"
                      >
                        <option value="pending">待联系</option>
                        <option value="contacted">已联系</option>
                        <option value="done">已到店</option>
                      </select>
                    </div>
                  </div>
                ))}
                {bookings.length === 0 && (
                  <div className="p-5 text-center text-[12.5px] text-[var(--text-muted)]">暂无预约线索</div>
                )}
              </section>

              <section className="ios-group divide-y divide-[var(--ios-separator)]">
                <div className="p-3.5 text-[14px] font-bold inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#34C759]" /> 学员练琴进度榜（{students.length}）
                </div>
                {students.slice(0, 20).map((s) => (
                  <div key={s.student_id} className="p-3 flex items-center justify-between text-[12.5px]">
                    <div>
                      <span className="font-bold">{s.display_name}</span>
                      {s.class_code && <span className="ml-1.5 font-mono text-[11px] text-[var(--text-muted)]">{s.class_code}</span>}
                    </div>
                    <div className="text-[var(--text-secondary)] tabular-nums">
                      累计 {Math.round(s.total_minutes)} 分钟 · 连续 {s.streak_days} 天
                    </div>
                  </div>
                ))}
                {students.length === 0 && (
                  <div className="p-5 text-center text-[12.5px] text-[var(--text-muted)]">暂无云端练琴记录</div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 6: ZERO-FEE PAYMENT QR CODES, STORE INFO & ADMIN PASSWORD   */}
        {/* =============================================================== */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {storeForm && (
              <form onSubmit={(e) => void handleSaveStore(e)} className="ios-group p-4 space-y-3.5">
                <h2 className="text-[15.5px] font-bold inline-flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-[#07C160]" /> 0 扣率收款码与门店配置
                </h2>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-[12px] border border-[var(--border-subtle)] p-3 text-center space-y-2">
                    <div className="text-[12.5px] font-bold text-[#07C160]">微信收款码（0 扣率）</div>
                    {storeForm.pay_qr_wechat_data_url ? (
                      <img src={storeForm.pay_qr_wechat_data_url} alt="微信收款码" className="w-28 h-28 mx-auto object-contain rounded-lg bg-white p-1 border" />
                    ) : (
                      <div className="w-28 h-28 mx-auto rounded-lg bg-[var(--bg-soft)] flex items-center justify-center text-[11px] text-[var(--text-muted)] px-2">
                        暂未上传（默认展示微信名片码）
                      </div>
                    )}
                    <label className="h-9 px-3 rounded-lg bg-[#07C160]/12 text-[#07C160] text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> 上传微信收款码
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleStoreQrUpload('pay_qr_wechat_data_url', e.target.files?.[0])} />
                    </label>
                  </div>

                  <div className="rounded-[12px] border border-[var(--border-subtle)] p-3 text-center space-y-2">
                    <div className="text-[12.5px] font-bold text-[#1677FF]">支付宝收款码（选填）</div>
                    {storeForm.pay_qr_alipay_data_url ? (
                      <img src={storeForm.pay_qr_alipay_data_url} alt="支付宝收款码" className="w-28 h-28 mx-auto object-contain rounded-lg bg-white p-1 border" />
                    ) : (
                      <div className="w-28 h-28 mx-auto rounded-lg bg-[var(--bg-soft)] flex items-center justify-center text-[11px] text-[var(--text-muted)] px-2">
                        未上传则下单页仅展示微信码
                      </div>
                    )}
                    <label className="h-9 px-3 rounded-lg bg-[#1677FF]/12 text-[#1677FF] text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> 上传支付宝码
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleStoreQrUpload('pay_qr_alipay_data_url', e.target.files?.[0])} />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">买课收款提示文案</label>
                  <input
                    value={storeForm.pay_notice_zh || ''}
                    onChange={(e) => setStoreForm({ ...storeForm, pay_notice_zh: e.target.value })}
                    className="w-full h-10 px-3 ios-search-field text-[13.5px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">门店名称</label>
                    <input value={storeForm.store_name} onChange={(e) => setStoreForm({ ...storeForm, store_name: e.target.value })} className="w-full h-10 px-3 ios-search-field text-[13.5px]" />
                  </div>
                  <div>
                    <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">地区招牌</label>
                    <input value={storeForm.store_region} onChange={(e) => setStoreForm({ ...storeForm, store_region: e.target.value })} className="w-full h-10 px-3 ios-search-field text-[13.5px]" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">老师微信号</label>
                    <input value={storeForm.wechat_id} onChange={(e) => setStoreForm({ ...storeForm, wechat_id: e.target.value })} className="w-full h-10 px-3 ios-search-field text-[13.5px]" />
                  </div>
                  <div>
                    <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">联系电话</label>
                    <input value={storeForm.phone} onChange={(e) => setStoreForm({ ...storeForm, phone: e.target.value })} className="w-full h-10 px-3 ios-search-field text-[13.5px]" />
                  </div>
                </div>

                <div>
                  <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">门店详细地址</label>
                  <input value={storeForm.store_address} onChange={(e) => setStoreForm({ ...storeForm, store_address: e.target.value })} className="w-full h-10 px-3 ios-search-field text-[13.5px]" />
                </div>

                <div>
                  <label className="text-[11.5px] text-[var(--text-muted)] block mb-1">门店公告</label>
                  <textarea rows={2} value={storeForm.notice_zh} onChange={(e) => setStoreForm({ ...storeForm, notice_zh: e.target.value })} className="w-full p-3 ios-search-field text-[13px]" />
                </div>

                <button type="submit" disabled={savingStore} className="w-full h-11 rounded-[12px] bg-[#34C759] text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-1.5">
                  <Save className="w-4 h-4" />
                  {savingStore ? '正在保存…' : '保存门店与 0 扣率收款码设置'}
                </button>
              </form>
            )}

            <div className="space-y-4">
              <form onSubmit={(e) => void handleUpdatePassword(e)} className="ios-group p-4 space-y-3">
                <h2 className="text-[15.5px] font-bold inline-flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[var(--accent)]" /> 独立后台管理员密码设置
                </h2>
                <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                  密码经 PBKDF2-SHA256 10 万次加盐哈希存储于云端 D1，设置新密码后任何初始默认口令将永久失效。即使忘记密码，也可通过校长邮箱验证码找回登录。
                </p>
                <input
                  type="password"
                  value={newAdminPwd}
                  onChange={(e) => setNewAdminPwd(e.target.value)}
                  placeholder="设置新的管理员密码（至少 6 位）"
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                />
                <input
                  type="password"
                  value={confirmAdminPwd}
                  onChange={(e) => setConfirmAdminPwd(e.target.value)}
                  placeholder="再次输入确认新密码"
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                />
                <button type="submit" disabled={savingPwd} className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[14px] font-bold">
                  {savingPwd ? '正在加密更新…' : '保存新的管理员密码'}
                </button>
              </form>

              <div className="ios-group p-4 space-y-2 text-[12.5px] text-[var(--text-secondary)]">
                <div className="font-bold text-[var(--text-primary)]">后期无缝升级官方自动支付说明</div>
                <p className="leading-relaxed">
                  当前采用 <strong>0% 平台扣率</strong> 的收款码直付 + 后台一键核销模式，资金 100% 进您的账户。
                  数据库 <code className="font-mono text-[11.5px]">course_orders</code> 已预留 <code className="font-mono text-[11.5px]">payment_channel</code>（wechat_pay / alipay）与 <code className="font-mono text-[11.5px]">external_trade_no</code> 字段，后期单量大了凭个体户执照接入微信/支付宝官方直连商户号即可全自动回调，历史订单与分销账本无缝衔接。
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Payment Proof Lightbox */}
      {proofLightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setProofLightbox(null)}
        >
          <img src={proofLightbox} alt="付款截图大图" className="max-w-full max-h-[85dvh] rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
};
