import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Info,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS } from '../data/songs';
import { IosSegmentedControl } from './IosPrimitives';
import {
  fetchWechatOauthStatus,
  getWechatOauthStartUrl,
  sendEmailAuthCode,
} from '../services/unifiedAuth';
import {
  claimGuestSongTrial,
  getGuestTrialState,
  GUEST_AUTH_EVENT,
  requestGuestAuth,
} from '../services/guestTrial';

const EMAIL_SUFFIXES = [
  { suffix: '@qq.com', label: '@qq.com 推荐' },
  { suffix: '@163.com', label: '@163.com' },
  { suffix: '@126.com', label: '@126.com' },
  { suffix: '@gmail.com', label: '@gmail.com' },
];

const PUBLIC_EXEMPT_PREFIXES = ['/download', '/dl', '/teacher', '/pitch'];

function safeDecodeParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Clean, non-overlapping inset guest trial notice rendered inside AppShell <main>
 * (below the fixed 44px NavBar — never covers Back / '+' / Theme buttons)
 */
export const GuestTrialBanner: React.FC = () => {
  const { pathname } = useLocation();
  const { user, authInitialized } = useApp();
  const [trialSongId, setTrialSongId] = useState<string>(() => getGuestTrialState().songId);

  useEffect(() => {
    setTrialSongId(getGuestTrialState().songId);
  }, [pathname]);

  const isExempt = PUBLIC_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isVerifiedAuthenticated = Boolean(user.loggedIn && user.userId);

  if (!authInitialized || isExempt || isVerifiedAuthenticated || pathname === '/auth') {
    return null;
  }

  return (
    <div className="mb-3 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5 text-[12px] shadow-xs">
      <div className="min-w-0 flex items-center gap-2 text-[var(--text-secondary)]">
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" aria-hidden="true" />
        <span className="truncate">
          {trialSongId
            ? '访客体验中 · 1 首试弹已开启，调音与黑板样板免费看'
            : `免登录先体验 · 试弹 1 首 + 调音 + 免费看黑板讲题`}
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {!Capacitor.isNativePlatform() && (
          <Link
            to="/download"
            className="px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-primary)] text-[11.5px] font-semibold inline-flex items-center gap-1 active:scale-95 transition"
          >
            <Download className="w-3 h-3 text-[var(--accent)]" />
            <span>下载 App</span>
          </Link>
        )}
        <button
          type="button"
          onClick={() =>
            requestGuestAuth(
              `10 秒免费 QQ 邮箱注册，永久解锁全部 ${CURATED_SONGS.length} 首曲库、42 关教程与 AI 拍照讲题。`
            )
          }
          className="px-2.5 py-1 rounded-full bg-[var(--accent)] text-white text-[11.5px] font-semibold active:scale-95 transition"
        >
          注册解锁
        </button>
      </div>
    </div>
  );
};

export const MandatoryAuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    user,
    storeSettings,
    authLoading,
    registerEmailCloud,
    loginEmailCloud,
    resetEmailPasswordCloud,
  } = useApp();

  const [tab, setTab] = useState<'register' | 'login' | 'reset'>('register');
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
  const [modalReason, setModalReason] = useState<string | null>(null);
  const [routeBlockedReason, setRouteBlockedReason] = useState<string | null>(null);
  const [copiedWx, setCopiedWx] = useState(false);

  const songCount = CURATED_SONGS.length;

  const handleCopyWechat = async () => {
    const wx = (storeSettings.wechat_id || 'Flining1990').trim();
    try {
      await navigator.clipboard.writeText(wx);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = wx;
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
    setCopiedWx(true);
    window.setTimeout(() => setCopiedWx(false), 2200);
  };

  const isExempt = PUBLIC_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isVerifiedAuthenticated = Boolean(user.loggedIn && user.userId);
  const showAuthModal = !isExempt && !isVerifiedAuthenticated && Boolean(modalReason || routeBlockedReason);

  const handleCloseModal = () => {
    setNotice(null);
    if (routeBlockedReason) {
      setRouteBlockedReason(null);
      setModalReason(null);
      navigate('/', { replace: true });
    } else {
      setModalReason(null);
    }
  };

  // Allow 1 free full song trial in /practice/:id or /score/:id/live; require QQ/email auth on 2nd distinct song
  useEffect(() => {
    if (isExempt || isVerifiedAuthenticated) {
      setRouteBlockedReason(null);
      setModalReason(null);
      return;
    }
    const matchPractice =
      pathname.match(/^\/practice\/([^/]+)$/) || pathname.match(/^\/score\/([^/]+)\/live$/);
    if (!matchPractice) {
      setRouteBlockedReason(null);
      return;
    }
    const songId = safeDecodeParam(matchPractice[1]);
    const res = claimGuestSongTrial(songId);
    if (!res.allowed) {
      setRouteBlockedReason(
        `您的 1 首免费试弹体验已使用完毕。10 秒 QQ 邮箱注册，永久解锁全部 ${songCount} 首曲库与完整跟弹功能。`
      );
    } else {
      setRouteBlockedReason(null);
    }
  }, [pathname, isExempt, isVerifiedAuthenticated, songCount]);

  useEffect(() => {
    const onRequireAuth = (ev: Event) => {
      if (isVerifiedAuthenticated) return;
      const custom = ev as CustomEvent<{ reason?: string }>;
      setNotice(null);
      setModalReason(
        custom.detail?.reason ||
          `10 秒免费 QQ 邮箱注册后，即可解锁全部 ${songCount} 首曲库、42 关教程与 AI 拍照讲题。`
      );
    };
    window.addEventListener(GUEST_AUTH_EVENT, onRequireAuth);
    return () => window.removeEventListener(GUEST_AUTH_EVENT, onRequireAuth);
  }, [isVerifiedAuthenticated, songCount]);

  // Escape key dismissal
  useEffect(() => {
    if (!showAuthModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAuthModal, routeBlockedReason]);

  useEffect(() => {
    if (showAuthModal) {
      void fetchWechatOauthStatus().then((st) => setWechatOauthConfigured(st.configured));
    }
  }, [showAuthModal]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  if (isExempt || isVerifiedAuthenticated) {
    return <>{children}</>;
  }

  const applyEmailSuffix = (suffix: string) => {
    const clean = email.trim();
    const local = clean.includes('@') ? clean.split('@')[0] : clean;
    setEmail(`${local}${suffix}`);
  };

  const handleSendCode = async (purpose: 'register' | 'login' | 'reset') => {
    const target = email.trim().toLowerCase();
    if (!target || !target.includes('@')) {
      setNotice({ ok: false, text: '请先输 QQ 号再点下方 @qq.com 补全，或输入完整邮箱' });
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
          text: res.message || '6 位验证码已发往您的邮箱，QQ 邮箱可在微信「QQ 邮箱提醒」直接查看。',
        });
      } else {
        if (res.cooldownSec) setCooldown(res.cooldownSec);
        setNotice({ ok: false, text: res.error || '发送失败，请稍后重试' });
      }
    } finally {
      setSendingCode(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setNotice({ ok: false, text: '请输入有效的邮箱地址（推荐使用 QQ 邮箱）' });
      return;
    }
    if (code.replace(/\D/g, '').length !== 6) {
      setNotice({ ok: false, text: '请先点「发送验证码」，填入邮箱收到的 6 位数字' });
      return;
    }
    if (password.trim().length < 6) {
      setNotice({ ok: false, text: '请设置至少 6 位登录密码（下次免收码直接登）' });
      return;
    }
    const res = await registerEmailCloud({
      email: cleanEmail,
      code: code.trim(),
      password: password.trim(),
      displayName: displayName.trim() || undefined,
      wechatId: regWechatId.trim() || undefined,
    });
    if (!res.ok) {
      setNotice({ ok: false, text: res.error || '注册失败' });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setNotice({ ok: false, text: '请输入完整的邮箱地址' });
      return;
    }
    const res = await loginEmailCloud(
      loginWithCode ? { email: cleanEmail, code: code.trim() } : { email: cleanEmail, password }
    );
    if (!res.ok) {
      setNotice({ ok: false, text: res.error || '邮箱或密码不正确' });
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setNotice({ ok: false, text: '请输入已注册的邮箱地址' });
      return;
    }
    if (code.replace(/\D/g, '').length !== 6) {
      setNotice({ ok: false, text: '请输入邮箱收到的 6 位重置验证码' });
      return;
    }
    if (password.trim().length < 6) {
      setNotice({ ok: false, text: '新密码需至少 6 位字符' });
      return;
    }
    const res = await resetEmailPasswordCloud({
      email: cleanEmail,
      code: code.trim(),
      newPassword: password.trim(),
    });
    if (!res.ok) {
      setNotice({ ok: false, text: res.error || '重置密码失败' });
    }
  };

  const activeReason = routeBlockedReason || modalReason;

  return (
    <>
      {children}

      {showAuthModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-gate-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
          className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm overflow-y-auto flex items-start sm:items-center justify-center px-4 py-6"
          style={{
            paddingTop: 'max(20px, env(safe-area-inset-top, 20px))',
            paddingBottom: 'max(20px, env(safe-area-inset-bottom, 20px))',
          }}
        >
          <div className="w-full max-w-md mx-auto space-y-4 bg-[var(--bg-canvas)] text-[var(--text-primary)] rounded-[22px] p-4 sm:p-5 shadow-2xl border border-[var(--border-subtle)] relative">
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="关闭登录弹窗"
              className="absolute right-3.5 top-3.5 w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center hover:text-[var(--text-primary)] active:scale-95 transition"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Brand Header */}
            <div className="text-center space-y-1.5 pt-1">
              <img
                src="/pwa-192.png"
                alt="指板光 FretGlow"
                className="w-11 h-11 mx-auto rounded-[12px] border border-[var(--border-subtle)]"
              />
              <div>
                <h2
                  id="auth-gate-title"
                  className="text-[19px] font-bold tracking-tight text-[var(--text-primary)]"
                >
                  免费注册解锁全部功能
                </h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  佳茵乐器 · 10 秒 QQ 邮箱验证，账号互通《指板光》与《词海擂台》
                </p>
              </div>
            </div>

            {/* Unified Email Auth Card */}
            <section className="ios-group p-3.5 sm:p-4 space-y-3.5">
              <div className="rounded-[10px] bg-[var(--accent-soft)] px-3 py-2 flex items-start gap-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <span className="font-medium text-[var(--text-primary)]">{activeReason}</span>
              </div>

              <IosSegmentedControl
                value={tab}
                onChange={(next) => {
                  setTab(next);
                  setNotice(null);
                }}
                options={[
                  { value: 'register', label: 'QQ/邮箱注册' },
                  { value: 'login', label: '密码登录' },
                  { value: 'reset', label: '忘记密码' },
                ]}
              />

              {/* Email input + 1-tap QQ/163 suffix chips */}
              <div className="space-y-2">
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="输入 QQ 号点下方补全，或填邮箱"
                    className="w-full h-11 pl-10 pr-3.5 ios-search-field text-[15px]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EMAIL_SUFFIXES.map((item) => (
                    <button
                      key={item.suffix}
                      type="button"
                      onClick={() => applyEmailSuffix(item.suffix)}
                      className={`h-8 px-2.5 rounded-full text-[12px] font-medium transition active:scale-95 ${
                        item.suffix === '@qq.com'
                          ? 'bg-[var(--color-info-soft)] text-[var(--color-info)] font-semibold'
                          : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {tab === 'register' && (
                <form onSubmit={(e) => void handleRegister(e)} className="space-y-3">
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
                      className="px-3.5 h-11 rounded-[10px] bg-[var(--color-info-soft)] text-[var(--color-info)] text-[13px] font-semibold font-readout shrink-0 disabled:opacity-50"
                    >
                      {cooldown > 0 ? `${cooldown}s` : sendingCode ? '发送中…' : '发送验证码'}
                    </button>
                  </div>
                  <p className="text-[11.5px] text-[var(--text-muted)] flex items-start gap-1.5 leading-snug">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>微信开过「QQ 邮箱提醒」会直接弹窗收到验证码；未收到请顺手查看垃圾箱。</span>
                  </p>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="设置密码（至少 6 位，下次直登）"
                      className="w-full h-11 pl-10 pr-3.5 ios-search-field text-[15px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="昵称（选填）"
                      className="min-w-0 h-10 px-3 ios-search-field text-[14px]"
                    />
                    <input
                      value={regWechatId}
                      onChange={(e) => setRegWechatId(e.target.value)}
                      placeholder="微信/手机（领试听礼）"
                      className="min-w-0 h-10 px-3 ios-search-field text-[13px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-11 rounded-[11px] bg-[var(--accent)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] disabled:opacity-60 transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {authLoading ? '正在验证并注册…' : '验证邮箱注册并进入《指板光》'}
                  </button>
                </form>
              )}

              {tab === 'login' && (
                <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
                  {loginWithCode ? (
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
                        onClick={() => void handleSendCode('login')}
                        className="px-3.5 h-11 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-semibold font-readout shrink-0 disabled:opacity-50"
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
                        placeholder="请输入登录密码"
                        className="w-full h-11 pl-10 pr-3.5 ios-search-field text-[15px]"
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-11 rounded-[11px] bg-[var(--accent)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] disabled:opacity-60 transition"
                  >
                    <LogIn className="w-4 h-4" />
                    {authLoading ? '正在验证登录…' : '安全登录并进入《指板光》'}
                  </button>
                  <div className="flex items-center justify-between text-[12px]">
                    <button
                      type="button"
                      onClick={() => setLoginWithCode((v) => !v)}
                      className="text-[var(--color-info)] font-medium"
                    >
                      {loginWithCode ? '改用密码登录' : '改用邮箱验证码登录'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('register')}
                      className="text-[var(--accent)] font-medium"
                    >
                      新用户去 QQ 邮箱注册 →
                    </button>
                  </div>
                </form>
              )}

              {tab === 'reset' && (
                <form onSubmit={(e) => void handleReset(e)} className="space-y-3">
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
                      className="px-3.5 h-11 rounded-[10px] bg-[var(--color-warn-soft)] text-[var(--color-warn)] text-[13px] font-semibold font-readout shrink-0 disabled:opacity-50"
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
                    className="w-full h-11 rounded-[11px] bg-[var(--text-primary)] text-[var(--bg-page)] text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] disabled:opacity-60 transition"
                  >
                    <KeyRound className="w-4 h-4" />
                    {authLoading ? '正在重置…' : '重置密码并自动进入'}
                  </button>
                </form>
              )}

              {wechatOauthConfigured && (
                <div className="pt-2 border-t border-[var(--ios-separator)]">
                  <a
                    href={getWechatOauthStartUrl(window.location.href)}
                    className="w-full h-11 rounded-[11px] bg-[#07C160] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
                  >
                    <MessageCircle className="w-4 h-4" />
                    微信官方一键授权登录
                  </a>
                </div>
              )}

              {notice && (
                <p
                  className={`text-[12.5px] font-medium text-center ${
                    notice.ok ? 'text-[var(--color-ok)]' : 'text-[var(--accent)]'
                  }`}
                >
                  {notice.text}
                </p>
              )}
            </section>

            {/* Direct WeChat Lead Capture Card (restrained neutral surface) */}
            <section className="ios-group p-3 flex items-center gap-3">
              <img
                src={storeSettings.qr_image_data_url || '/wechat-qr.webp'}
                alt="临城佳茵乐器冯老师微信二维码"
                className="w-15 h-15 w-14 h-14 rounded-[10px] bg-white p-1 shrink-0 object-contain border border-[var(--border-subtle)]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  收码不便，或想约免费调琴 / 试听？
                </div>
                <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">
                  长按加临城冯老师微信，免费享<strong>调弦距/验琴</strong>与全科体验口令。
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyWechat()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-ok-soft)] text-[var(--color-ok)] text-[11.5px] font-semibold active:scale-95 transition"
                >
                  {copiedWx ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedWx
                    ? `已复制微信号 ${storeSettings.wechat_id || 'Flining1990'}`
                    : `复制微信：${storeSettings.wechat_id || 'Flining1990'}`}
                </button>
              </div>
            </section>

            {/* Dismiss / Return or Download Link */}
            <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)] px-1">
              <button
                type="button"
                onClick={handleCloseModal}
                className="h-9 px-3 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
              >
                {routeBlockedReason ? '返回曲库首页' : '暂不注册，先逛逛'}
              </button>
              <Link
                to="/download"
                onClick={() => {
                  setModalReason(null);
                  setRouteBlockedReason(null);
                }}
                className="h-9 px-3 inline-flex items-center gap-1 text-[var(--color-info)] active:opacity-60"
              >
                <Download className="w-3.5 h-3.5" /> 下载手机客户端
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
