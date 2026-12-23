import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  MessageCircle,
  GraduationCap,
  Crown,
  CheckCircle2,
  MapPin,
  Award,
  Moon,
  Guitar,
  Globe,
  User,
  Volume2,
  Cloud,
  Download,
  Swords,
  Copy,
  Check,
  KeyRound,
  RefreshCw,
  ShoppingBag,
  Wallet,
  BookOpen,
  Info,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS } from '../data/songs';
import { guitarSynth, type GuitarVoice } from '../audio/guitarSynth';
import { IosListRow, IosSegmentedControl, IosSquircleIcon, IosSwitch } from '../components/IosPrimitives';
import {
  buildPersonalReferralUrl,
  fetchWechatOauthStatus,
  getWechatOauthStartUrl,
  sendEmailAuthCode,
} from '../services/unifiedAuth';

const EMAIL_SUFFIXES = [
  { suffix: '@qq.com', label: '@qq.com 推荐' },
  { suffix: '@163.com', label: '@163.com' },
  { suffix: '@126.com', label: '@126.com' },
  { suffix: '@gmail.com', label: '@gmail.com' },
];

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    theme,
    toggleTheme,
    lang,
    toggleLang,
    t,
    voice,
    setVoice,
    user,
    stats,
    authLoading,
    registerEmailCloud,
    loginEmailCloud,
    resetEmailPasswordCloud,
    bindStudentClass,
    refreshAuthUser,
    verifyFriendCode,
    applyFriendByWechat,
    openWordPkWithSso,
    logout,
    setPosterOpen,
    setStoreModalOpen,
    storeSettings,
    lastCloudSyncAt,
    syncingCloud,
    syncCloudNow,
  } = useApp();

  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [loginWithCode, setLoginWithCode] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [regWechatId, setRegWechatId] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  const [wechatOauthConfigured, setWechatOauthConfigured] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Friend verification, class code binding & referral sharing controls
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [applyWechatInput, setApplyWechatInput] = useState('');
  const [classCodeInput, setClassCodeInput] = useState('');
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendMsg, setFriendMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    void fetchWechatOauthStatus().then((st) => setWechatOauthConfigured(st.configured));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const applyEmailSuffix = (suffix: string) => {
    const clean = email.trim();
    const local = clean.includes('@') ? clean.split('@')[0] : clean;
    setEmail(`${local}${suffix}`);
  };

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = val;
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
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2200);
  };

  const handleSendCode = async (purpose: 'register' | 'login' | 'reset') => {
    const target = email.trim().toLowerCase();
    if (!target || !target.includes('@')) {
      setNotice({ ok: false, text: '请先输入您的邮箱（可先输 QQ 号，再点下方 @qq.com 一键补全）' });
      return;
    }
    setSendingCode(true);
    setNotice(null);
    try {
      const res = await sendEmailAuthCode(target, purpose);
      if (res.ok) {
        setCooldown(res.cooldownSec || 60);
        setNotice({
          ok: true,
          text: res.message || '6 位真验证码已发送！QQ 邮箱可在微信「QQ 邮箱提醒」里直接看到',
        });
      } else {
        if (res.cooldownSec) setCooldown(res.cooldownSec);
        setNotice({ ok: false, text: res.error || '发送失败，请稍后重试' });
      }
    } finally {
      setSendingCode(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setNotice({ ok: false, text: '请输入完整的邮箱地址（如 123456@qq.com）' });
      return;
    }
    const res = await loginEmailCloud(
      loginWithCode ? { email: cleanEmail, code: code.trim() } : { email: cleanEmail, password }
    );
    if (res.ok) {
      setNotice({ ok: true, text: '登录成功！《指板光》与《词海擂台》已自动打通免重复登录' });
    } else {
      setNotice({ ok: false, text: res.error || '登录失败' });
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setNotice({ ok: false, text: '请输入有效的邮箱地址（推荐使用 QQ 邮箱）' });
      return;
    }
    if (code.replace(/\D/g, '').length !== 6) {
      setNotice({ ok: false, text: '请先点击「获取验证码」，填入邮箱收到的 6 位数字' });
      return;
    }
    if (password.trim().length < 6) {
      setNotice({ ok: false, text: '请设置至少 6 位登录密码' });
      return;
    }
    const res = await registerEmailCloud({
      email: cleanEmail,
      code: code.trim(),
      password: password.trim(),
      displayName: displayName.trim() || undefined,
      wechatId: regWechatId.trim() || undefined,
    });
    if (res.ok) {
      setNotice({
        ok: true,
        text: res.referralApplied
          ? '邮箱验证注册成功，已赠送受邀首局免费复活券，双端自动互通。'
          : '邮箱验证注册成功，《指板光》与《词海擂台》已自动打通。',
      });
    } else {
      setNotice({ ok: false, text: res.error || '注册失败' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setNotice({ ok: false, text: '请输入已注册的邮箱地址' });
      return;
    }
    if (code.replace(/\D/g, '').length !== 6) {
      setNotice({ ok: false, text: '请输入邮箱收到的 6 位验证码' });
      return;
    }
    if (password.trim().length < 6) {
      setNotice({ ok: false, text: '新密码至少 6 位字符' });
      return;
    }
    const res = await resetEmailPasswordCloud({
      email: cleanEmail,
      code: code.trim(),
      newPassword: password.trim(),
    });
    if (res.ok) {
      setNotice({ ok: true, text: '密码已重置并自动登录！' });
    } else {
      setNotice({ ok: false, text: res.error || '重置失败' });
    }
  };

  const handleBindClassCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classCodeInput.trim()) return;
    setFriendBusy(true);
    setFriendMsg(null);
    try {
      const res = await bindStudentClass(classCodeInput.trim());
      if (res.ok) {
        setClassCodeInput('');
        setFriendMsg({ ok: true, text: '班级口令绑定成功，每周作业、Pro 与好友特权已开通。' });
      } else {
        setFriendMsg({ ok: false, text: res.error || '口令无效' });
      }
    } finally {
      setFriendBusy(false);
    }
  };

  const handleVerifyFriendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendCodeInput.trim()) return;
    setFriendBusy(true);
    setFriendMsg(null);
    try {
      const res = await verifyFriendCode(friendCodeInput.trim());
      if (res.ok) {
        setFriendCodeInput('');
        setFriendMsg({ ok: true, text: '已认证「佳茵好友」，《词海擂台》复活特权与全年级词库已同步开通。' });
      } else {
        setFriendMsg({ ok: false, text: res.error || '口令不对，请加冯老师微信 Flining1990 领取' });
      }
    } finally {
      setFriendBusy(false);
    }
  };

  const handleApplyFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const wx = (applyWechatInput || user.wechatId || '').trim();
    if (!wx) {
      setFriendMsg({ ok: false, text: '请先填写您的微信号，方便冯老师核对' });
      return;
    }
    setFriendBusy(true);
    setFriendMsg(null);
    try {
      const res = await applyFriendByWechat(wx);
      if (res.ok) {
        setFriendMsg({ ok: true, text: '已提交给冯老师后台审核！通过后自动点亮「佳茵好友」徽章' });
      } else {
        setFriendMsg({ ok: false, text: res.error || '提交失败，请重试' });
      }
    } finally {
      setFriendBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Native iOS Large Title */}
      <div className="pt-0.5">
        <h1 className="ios-large-title">{t('我的', 'Account')}</h1>
      </div>

      {/* Apple ID / Apple Music Profile Card with Live Practice Stats */}
      <section
        className="ios-group p-4 sm:p-5 space-y-4 relative overflow-hidden"
        style={{
          backgroundImage: 'linear-gradient(135deg, rgba(250,45,72,0.06) 0%, rgba(255,149,0,0.04) 48%, transparent 100%)',
        }}
      >
        <div className="flex items-center gap-3.5">
          <div
            className="w-14 h-14 rounded-full shrink-0 flex items-center justify-center text-white"
            style={{
              background: user.loggedIn
                ? 'linear-gradient(145deg, #FA2D48 0%, #FF6B5B 100%)'
                : 'linear-gradient(145deg, #8E8E93 0%, #636366 100%)',
              boxShadow: user.loggedIn
                ? '0 8px 20px -5px rgba(250, 45, 72, 0.48), inset 0 1px 0 rgba(255,255,255,0.4)'
                : undefined,
            }}
          >
            <User className="w-7 h-7" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[19px] font-bold text-[var(--text-primary)] truncate">
                {user.loggedIn ? user.displayName : t('未登录琴友', 'Guest Guitarist')}
              </span>
              {user.loggedIn && (user.ambassadorLevel || 0) >= 1 ? (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--color-warn-soft)] text-[var(--color-warn)] text-[11px] font-semibold">
                  <Crown className="w-3 h-3" /> 推广大使
                </span>
              ) : user.loggedIn && user.isFriend ? (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--color-ok-soft)] text-[var(--color-ok)] text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> 佳茵好友
                </span>
              ) : user.isPro ? (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--color-warn-soft)] text-[var(--color-warn)] text-[11px] font-semibold">
                  <Crown className="w-3 h-3" /> Pro
                </span>
              ) : null}
            </div>
            <p className="text-[13px] text-[var(--text-muted)] truncate mt-0.5">
              {user.loggedIn
                ? user.email
                  ? `${user.email} · ${user.reviveStatus?.badgeText || '已验证邮箱'}`
                  : user.reviveStatus?.badgeText || '佳茵统一账号'
                : t('用 QQ 邮箱/常用邮箱真验证码注册，与《词海擂台》双端互通', 'Verify with email to sync FretGlow & Word PK')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--ios-separator)]">
          <div className="rounded-[12px] bg-[var(--bg-soft)]/70 py-2 px-2 text-center">
            <div className="text-[17px] font-extrabold font-readout text-[var(--accent)] leading-none">
              {stats.streakDays}
            </div>
            <div className="text-[10.5px] text-[var(--text-muted)] mt-1">{t('连续打卡(天)', 'Day Streak')}</div>
          </div>
          <div className="rounded-[12px] bg-[var(--bg-soft)]/70 py-2 px-2 text-center">
            <div className="text-[17px] font-extrabold font-readout text-[var(--text-primary)] leading-none">
              {Math.round(Object.values(stats.minutesByCategory).reduce((a, b) => a + b, 0))}
            </div>
            <div className="text-[10.5px] text-[var(--text-muted)] mt-1">{t('累计练琴(分)', 'Practice Min')}</div>
          </div>
          <div className="rounded-[12px] bg-[var(--bg-soft)]/70 py-2 px-2 text-center">
            <div className="text-[17px] font-extrabold font-readout text-[#34C759] leading-none">
              {stats.masteredLessons.length}
            </div>
            <div className="text-[10.5px] text-[var(--text-muted)] mt-1">{t('已通关关卡', 'Lessons')}</div>
          </div>
        </div>
      </section>

      {/* Native iOS Grouped Preferences (Replaces Top Navbar Clutter!) */}
      <div>
        <div className="ios-section-header">{t('外观与琴声偏好', 'PREFERENCES')}</div>
        <section className="ios-group overflow-hidden">
          {/* 3-Guitar Timbre Segmented Row */}
          <div className="px-4 py-3 space-y-2.5 relative">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <IosSquircleIcon bg="#FA2D48">
                  <Guitar className="w-4 h-4" />
                </IosSquircleIcon>
                <span className="text-[15px] font-medium text-[var(--text-primary)]">
                  {t('吉他原声音色', 'Guitar Timbre')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  guitarSynth.unlock();
                  guitarSynth.strumChord([-1, 3, 2, 0, 1, 0], { volume: 0.72 });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold active:opacity-60"
              >
                <Volume2 className="w-3.5 h-3.5" />
                {t('试听 C 和弦', 'Test Sound')}
              </button>
            </div>
            <IosSegmentedControl<GuitarVoice>
              size="sm"
              value={voice}
              onChange={(v) => {
                setVoice(v);
                guitarSynth.unlock();
                guitarSynth.strumChord([-1, 3, 2, 0, 1, 0], { voice: v, volume: 0.72 });
              }}
              options={[
                { value: 'acoustic', label: t('民谣钢弦', 'Acoustic') },
                { value: 'classical', label: t('古典尼龙', 'Classical') },
                { value: 'electric', label: t('清音电吉', 'Electric') },
              ]}
            />
            <span className="ios-hairline-bottom" style={{ left: '60px' }} />
          </div>

          {/* Dark Mode Switch */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#5856D6">
                <Moon className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title={t('深色模式', 'Dark Mode')}
            subtitle={t('OLED 极光暗夜视觉', 'True OLED Dark theme')}
            right={<IosSwitch checked={theme === 'dark'} onChange={toggleTheme} ariaLabel="深色模式" />}
          />

          {/* Bilingual Language Segmented Row */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#007AFF">
                <Globe className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title={t('界面语言', 'Language')}
            right={
              <div className="w-28">
                <IosSegmentedControl
                  size="sm"
                  value={lang}
                  onChange={(v) => {
                    if (v !== lang) toggleLang();
                  }}
                  options={[
                    { value: 'zh', label: '中文' },
                    { value: 'en', label: 'EN' },
                  ]}
                />
              </div>
            }
          />

          {/* Daily Honor Card */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#FF9500">
                <Award className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title={t('今日练琴荣誉战报', 'Daily Practice Honor Card')}
            subtitle={t('生成高清打卡图发朋友圈或家长群', 'Export shareable check-in card')}
            onClick={() => setPosterOpen(true)}
            chevron
          />

          {/* Local Care Booking */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#34C759">
                <MapPin className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title={t('佳茵乐器 · 免费验琴与试听', 'Jiayin Music · Local Care')}
            subtitle={t('河北邢台临城线下公益弦距体检', 'Free setup check & trial lesson')}
            onClick={() => setStoreModalOpen(true)}
            chevron
          />

          {/* Zero-Fee Guitar Course Shop */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#FA2D48">
                <ShoppingBag className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title="佳茵选课中心"
            subtitle="0 扣率直付 · 体验课、系统班、买琴套餐与 VIP"
            value="0 费率"
            onClick={() => navigate('/courses')}
            chevron
          />

          {/* 1-Level Referral Commission & Points Wallet */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#34C759">
                <Wallet className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title="推荐好友赚抽成"
            subtitle="一级直推永久锁客，满 ¥10 免费提现或换积分"
            value={
              user.commissionBalanceCents || user.pointsBalance
                ? `¥${((user.commissionBalanceCents || 0) / 100).toFixed(0)} · ${user.pointsBalance || 0}分`
                : '查看收益'
            }
            onClick={() => navigate('/courses?tab=rewards')}
            chevron
          />

          {/* App Download Center */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#007AFF">
                <Download className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title={t('下载手机客户端 / 分享下载页', 'Download Mobile App')}
            subtitle={t('安卓 APK、iPhone 桌面版与 iOS IPA', 'Android APK & iOS App')}
            value="v2.8.4"
            onClick={() => navigate('/download')}
            chevron
            isLast
          />
        </section>
      </div>

      {/* Parent Companion Zone */}
      <div>
        <div className="ios-section-header">家长伴学专区 · 孩子作业与背单词</div>
        <section className="ios-group overflow-hidden">
          <IosListRow
            icon={
              <IosSquircleIcon bg="#5856D6">
                <BookOpen className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title="AI 名师白板讲题（孩子数理化作业）"
            subtitle="拍作业/几何/物理电路图，自动生成分步板书精讲"
            onClick={() => navigate('/studio?mode=stem')}
            chevron
          />
          <IosListRow
            icon={
              <IosSquircleIcon bg="#FF9500">
                <Swords className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title="《词海擂台》小学/中学背词闯关"
            subtitle="已与当前佳茵账号互通，点击免登录直接开战"
            onClick={openWordPkWithSso}
            chevron
            isLast
          />
        </section>
      </div>

      {/* Account Auth / Unified Jiayin SSO & Fission Center */}
      <div>
        <div className="ios-section-header">{t('佳茵统一账号 · 与《词海擂台》互通', 'UNIFIED ACCOUNT & SSO')}</div>
        {user.loggedIn ? (
          <div className="space-y-3">
            {/* Unified Friend & Fission Card */}
            <section className="ios-group p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[var(--accent)]" />
                  <span className="text-[14px] font-bold text-[var(--text-primary)]">
                    好友复活特权 & 邀请裂变
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshAuthUser()}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent)] active:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${authLoading ? 'animate-spin' : ''}`} />
                  刷新状态
                </button>
              </div>

              <div className="rounded-[12px] bg-[var(--bg-soft)] p-3 space-y-1.5">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  {user.reviveStatus?.badgeText || (user.isFriend ? '已认证 · 佳茵好友' : '待认证好友')}
                </div>
                <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                  {user.reviveStatus?.nextHint ||
                    '添加冯立宁老师微信（Flining1990）认证好友后，玩《词海擂台》每日免费直通复活，分享海报解锁当日无限复活！'}
                </p>
              </div>

              {user.inviteCode && (
                <div className="rounded-[12px] border border-[var(--border-subtle)] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--text-secondary)]">
                      我的专属邀请码：<strong className="font-mono text-[var(--text-primary)]">{user.inviteCode}</strong>
                    </span>
                    <span className="font-bold text-[#FF9500]">
                      已邀 {user.invitedCount || 0}/{user.reviveStatus?.ambassadorThreshold || 3} 位新好友
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-soft)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FF9500] to-[#FA2D48] transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(((user.invitedCount || 0) / (user.reviveStatus?.ambassadorThreshold || 3)) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void copyText('ref', buildPersonalReferralUrl(user.inviteCode!))}
                      className="flex-1 h-9 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold inline-flex items-center justify-center gap-1 active:opacity-70"
                    >
                      {copiedKey === 'ref' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'ref' ? '已复制专属裂变链接' : '复制专属邀请链接'}
                    </button>
                    <button
                      type="button"
                      onClick={openWordPkWithSso}
                      className="px-3.5 h-9 rounded-[10px] bg-[#FF9500] text-white text-[12px] font-semibold inline-flex items-center gap-1 active:opacity-80"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      免登去对战
                    </button>
                  </div>
                </div>
              )}

              {!user.studentClassCode && (
                <form
                  onSubmit={(e) => void handleBindClassCode(e)}
                  className="rounded-[12px] bg-[var(--color-warn-soft)] border border-[var(--color-warn)]/25 p-3 space-y-2"
                >
                  <div className="text-[12.5px] font-semibold text-[var(--color-warn)] inline-flex items-center gap-1">
                    <GraduationCap className="w-4 h-4 shrink-0" /> 佳茵在读学员？绑定班级口令同步每周作业
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={classCodeInput}
                      onChange={(e) => setClassCodeInput(e.target.value)}
                      placeholder="输入班级口令（如 JIAYIN2026）"
                      className="flex-1 min-w-0 h-9 px-3 rounded-[9px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px] font-readout uppercase"
                    />
                    <button
                      type="submit"
                      disabled={friendBusy}
                      className="px-3.5 h-9 rounded-[9px] bg-[var(--accent)] text-white text-[12px] font-semibold shrink-0"
                    >
                      绑定
                    </button>
                  </div>
                </form>
              )}

              {!user.isFriend && (
                <div className="rounded-[12px] bg-[var(--color-ok-soft)] border border-[var(--color-ok)]/25 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[var(--color-ok)]">
                      加冯老师微信（{storeSettings.wechat_id || 'Flining1990'}）认证好友
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText('wx', storeSettings.wechat_id || 'Flining1990')}
                      className="px-2.5 py-1 rounded-full bg-[var(--color-ok)] text-white text-[11px] font-semibold shrink-0"
                    >
                      {copiedKey === 'wx' ? '已复制' : '复制微信号'}
                    </button>
                  </div>
                  <form onSubmit={(e) => void handleVerifyFriendCode(e)} className="flex gap-2">
                    <input
                      value={friendCodeInput}
                      onChange={(e) => setFriendCodeInput(e.target.value)}
                      placeholder="输入冯老师发的好友口令"
                      className="flex-1 min-w-0 h-9 px-3 rounded-[9px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px] font-readout uppercase"
                    />
                    <button
                      type="submit"
                      disabled={friendBusy}
                      className="px-3 h-9 rounded-[9px] bg-[var(--text-primary)] text-[var(--bg-page)] text-[12px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> 认证
                    </button>
                  </form>
                  <form onSubmit={(e) => void handleApplyFriend(e)} className="flex gap-2">
                    <input
                      value={applyWechatInput}
                      onChange={(e) => setApplyWechatInput(e.target.value)}
                      placeholder={user.wechatId ? `您的微信号：${user.wechatId}` : '填自己微信号，让老师后台一键通过'}
                      className="flex-1 min-w-0 h-9 px-3 rounded-[9px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px]"
                    />
                    <button
                      type="submit"
                      disabled={friendBusy}
                      className="px-3 h-9 rounded-[9px] bg-[var(--color-ok)] text-white text-[12px] font-semibold shrink-0"
                    >
                      {user.friendStatus === 'pending' ? '审核中' : '我已添加'}
                    </button>
                  </form>
                </div>
              )}

              {friendMsg && (
                <p
                  className={`text-[12.5px] font-semibold ${
                    friendMsg.ok ? 'text-[var(--color-ok)]' : 'text-[var(--accent)]'
                  }`}
                >
                  {friendMsg.text}
                </p>
              )}
            </section>

            <section className="ios-group overflow-hidden">
              <IosListRow
                icon={
                  <IosSquircleIcon bg="#007AFF">
                    <Cloud className="w-4 h-4" />
                  </IosSquircleIcon>
                }
                title={t('云端跨设备进度同步', 'Cloud Progress Sync')}
                subtitle={
                  lastCloudSyncAt
                    ? t(`已同步于 ${new Date(lastCloudSyncAt).toLocaleTimeString('zh-CN')}`, `Synced ${new Date(lastCloudSyncAt).toLocaleTimeString()}`)
                    : t('自动保存连胜天数、练习时长与自建谱', 'Auto-saves streaks, minutes & custom charts')
                }
                right={
                  <button
                    type="button"
                    onClick={() => void syncCloudNow()}
                    disabled={syncingCloud}
                    className="px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold active:opacity-60"
                  >
                    {syncingCloud ? t('同步中…', 'Syncing') : t('立即同步', 'Sync Now')}
                  </button>
                }
              />
              <IosListRow
                title={t('退出当前账号（双端同步退出）', 'Sign Out')}
                onClick={logout}
                danger
                isLast
              />
            </section>
          </div>
        ) : (
          <section className="ios-group p-4 space-y-4">
            <div className="rounded-[12px] bg-[var(--accent-soft)]/60 px-3 py-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
              <strong>100% 真实邮箱验证（推荐使用 QQ 邮箱）</strong>：注册发 6 位真验证码邮件、加密密码登录，<strong>《指板光》App 与《词海擂台》双端自动互通</strong>。
            </div>

            <IosSegmentedControl
              size="sm"
              value={tab}
              onChange={(next) => {
                setTab(next);
                setNotice(null);
              }}
              options={[
                { value: 'login', label: t('密码登录', 'Sign In') },
                { value: 'register', label: t('QQ/邮箱注册', 'Register') },
                { value: 'reset', label: t('忘记密码', 'Reset') },
              ]}
            />

            {/* Shared Email Input + 1-Tap QQ/163 Suffix Chips */}
            <div className="space-y-2">
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="输 QQ 号点下方 @qq.com，或输入完整邮箱"
                  className="w-full h-11 pl-10 pr-3.5 ios-search-field text-[15px]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EMAIL_SUFFIXES.map((item) => (
                  <button
                    key={item.suffix}
                    type="button"
                    onClick={() => applyEmailSuffix(item.suffix)}
                    className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition active:scale-95 ${
                      item.suffix === '@qq.com'
                        ? 'bg-[#007AFF]/12 text-[#007AFF]'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {tab === 'login' && (
              <form onSubmit={(e) => void handleEmailLogin(e)} className="space-y-3">
                {loginWithCode ? (
                  <div className="flex gap-2">
                    <input
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      inputMode="numeric"
                      placeholder="邮箱收到的 6 位数字验证码"
                      className="flex-1 min-w-0 h-11 px-3.5 ios-search-field text-[15px] font-readout tracking-widest"
                    />
                    <button
                      type="button"
                      disabled={sendingCode || cooldown > 0}
                      onClick={() => void handleSendCode('login')}
                      className="px-3.5 h-11 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-semibold shrink-0 disabled:opacity-50"
                    >
                      {cooldown > 0 ? `${cooldown}s` : sendingCode ? '发送中…' : '获取验证码'}
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="请输入登录密码（6 位以上）"
                      className="w-full h-11 pl-10 pr-3.5 ios-search-field text-[15px]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
                >
                  <Mail className="w-4 h-4" />
                  {authLoading ? '验证登录中…' : '安全登录（双端互通）'}
                </button>

                <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)] pt-0.5">
                  <button
                    type="button"
                    onClick={() => setLoginWithCode((v) => !v)}
                    className="text-[#007AFF] font-semibold"
                  >
                    {loginWithCode ? '改用密码登录' : '改用邮箱验证码登录'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('register')}
                    className="text-[var(--accent)] font-semibold"
                  >
                    还没账号？去 QQ 邮箱注册 →
                  </button>
                </div>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={(e) => void handleEmailRegister(e)} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    placeholder="输入 6 位邮箱验证码"
                    className="flex-1 min-w-0 h-11 px-3.5 ios-search-field text-[15px] font-readout tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={sendingCode || cooldown > 0}
                    onClick={() => void handleSendCode('register')}
                    className="px-3.5 h-11 rounded-[10px] bg-[#007AFF]/12 text-[#007AFF] text-[13px] font-bold shrink-0 disabled:opacity-50"
                  >
                    {cooldown > 0 ? `${cooldown}s 后重发` : sendingCode ? '发送中…' : '发送验证码'}
                  </button>
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>微信绑定过「QQ 邮箱提醒」会直接弹窗收到验证码；未收到请顺手查看垃圾箱。</span>
                </p>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="设置登录密码（至少 6 位，以后免收码直接登）"
                    className="w-full h-11 pl-10 pr-3.5 ios-search-field text-[15px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="昵称（选填）"
                    className="h-10 px-3 ios-search-field text-[14px]"
                  />
                  <input
                    value={regWechatId}
                    onChange={(e) => setRegWechatId(e.target.value)}
                    placeholder="微信号（选填，核对好友）"
                    className="h-10 px-3 ios-search-field text-[14px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full h-11 rounded-[12px] bg-[#34C759] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {authLoading ? '正在验证并注册…' : '验证邮箱并完成注册'}
                </button>
              </form>
            )}

            {tab === 'reset' && (
              <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    placeholder="输入 6 位重置验证码"
                    className="flex-1 min-w-0 h-11 px-3.5 ios-search-field text-[15px] font-readout tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={sendingCode || cooldown > 0}
                    onClick={() => void handleSendCode('reset')}
                    className="px-3.5 h-11 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-semibold shrink-0 disabled:opacity-50"
                  >
                    {cooldown > 0 ? `${cooldown}s` : sendingCode ? '发送中…' : '获取验证码'}
                  </button>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="设置新的登录密码（至少 6 位）"
                  className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                />
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full h-11 rounded-[12px] bg-[#FF9500] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  {authLoading ? '正在重置…' : '重置密码并自动登录'}
                </button>
              </form>
            )}

            {wechatOauthConfigured && (
              <div className="pt-2 border-t border-[var(--ios-separator)]">
                <a
                  href={getWechatOauthStartUrl(window.location.href)}
                  className="w-full h-11 rounded-[12px] bg-[#07C160] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
                >
                  <MessageCircle className="w-4 h-4" />
                  微信官方一键授权登录
                </a>
              </div>
            )}

            {notice && (
              <p
                className={`text-[13px] font-semibold text-center ${
                  notice.ok ? 'text-[var(--color-ok)]' : 'text-[var(--accent)]'
                }`}
              >
                {notice.text}
              </p>
            )}
          </section>
        )}
      </div>

      {/* Pro Architecture Summary */}
      <div>
        <div className="ios-section-header">{t('会员权益说明（公测全免）', 'FRETGLOW PRO · BETA FREE')}</div>
        <section className="ios-group p-4 space-y-2.5 text-[13px] text-[var(--text-secondary)]">
          {[
            t(
              `全部 ${CURATED_SONGS.length} 首完整曲谱、42 关系统教程、21 项训练与 9 大工具持续开放`,
              `All ${CURATED_SONGS.length} songs, 42 guided lessons, 21 drills & 9 tools`
            ),
            t('支持 AI 拍照识谱转可跟弹曲谱与 MIDI/ChordPro 本地导入', 'AI photo-to-chart OCR + offline MIDI/ChordPro import'),
            t('佳茵乐器学员凭班级口令同步每周定制课后作业', 'Jiayin Music students sync weekly class homework via code'),
          ].map((line, i) => (
            <div key={i} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-ok)] shrink-0 mt-0.5" />
              <span>{line}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};
