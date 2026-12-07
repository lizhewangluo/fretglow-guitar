import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Shield,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { IosSegmentedControl } from './IosPrimitives';
import {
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

const PUBLIC_EXEMPT_PREFIXES = ['/download', '/dl', '/teacher'];

export const MandatoryAuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const {
    user,
    authLoading,
    authInitialized,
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

  const isExempt = PUBLIC_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isVerifiedAuthenticated = Boolean(user.loggedIn && user.userId);

  useEffect(() => {
    if (!isVerifiedAuthenticated && !isExempt) {
      void fetchWechatOauthStatus().then((st) => setWechatOauthConfigured(st.configured));
    }
  }, [isExempt, isVerifiedAuthenticated]);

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

  if (!authInitialized) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-canvas)] flex flex-col items-center justify-center px-6 text-center">
        <img
          src="/pwa-192.png"
          alt="指板光 FretGlow"
          className="w-16 h-16 rounded-[18px] shadow-md border border-[var(--border-subtle)] mb-4"
        />
        <div className="text-[18px] font-bold text-[var(--text-primary)]">指板光 · FretGlow</div>
        <div className="text-[13px] text-[var(--text-muted)] mt-1.5">正在同步佳茵统一账号状态…</div>
      </div>
    );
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
          text: res.message || '6 位真验证码已发往您的邮箱！QQ 邮箱可在微信「QQ 邮箱提醒」里直接查看',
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

  return (
    <div
      className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-center px-4 py-8"
      style={{
        paddingTop: 'max(28px, env(safe-area-inset-top, 28px))',
        paddingBottom: 'max(28px, env(safe-area-inset-bottom, 28px))',
      }}
    >
      <div className="w-full max-w-md mx-auto space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <img
            src="/pwa-192.png"
            alt="指板光 FretGlow"
            className="w-16 h-16 mx-auto rounded-[18px] shadow-md border border-[var(--border-subtle)]"
          />
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
              指板光 · FretGlow
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
              佳茵乐器教研出品 · 登录后免费使用全部曲谱、工具与 AI 名师白板
            </p>
          </div>
        </div>

        {/* Unified Email Auth Card */}
        <section className="ios-group p-4 sm:p-5 space-y-4">
          <div className="rounded-[12px] bg-[var(--accent-soft)]/70 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <span>
              <strong>请先验证邮箱登录</strong>（推荐 QQ 邮箱，微信内秒收 6 位码）。一次登录，<strong>《指板光》App 与《词海擂台》双端自动互通</strong>！
            </span>
          </div>

          <IosSegmentedControl
            size="sm"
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

          {tab === 'register' && (
            <form onSubmit={(e) => void handleRegister(e)} className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  placeholder="输入 6 位邮箱验证码"
                  className="flex-1 min-w-0 h-11 px-3.5 ios-search-field text-[15px] font-mono tracking-widest"
                />
                <button
                  type="button"
                  disabled={sendingCode || cooldown > 0}
                  onClick={() => void handleSendCode('register')}
                  className="px-3.5 h-11 rounded-[10px] bg-[#007AFF]/12 text-[#007AFF] text-[13px] font-bold shrink-0 disabled:opacity-50"
                >
                  {cooldown > 0 ? `${cooldown}s` : sendingCode ? '发送中…' : '发送验证码'}
                </button>
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)]">
                💡 微信开过「QQ 邮箱提醒」会直接弹窗收到验证码；未收到请顺手看垃圾箱。
              </p>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="设置密码（至少 6 位，以后免收码直接登）"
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
                  placeholder="微信号（选填）"
                  className="h-10 px-3 ios-search-field text-[14px]"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full h-11 rounded-[12px] bg-[#34C759] text-white text-[15px] font-bold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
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
                    className="flex-1 min-w-0 h-11 px-3.5 ios-search-field text-[15px] font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={sendingCode || cooldown > 0}
                    onClick={() => void handleSendCode('login')}
                    className="px-3.5 h-11 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-bold shrink-0 disabled:opacity-50"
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
                className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-bold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {authLoading ? '正在验证登录…' : '安全登录并进入《指板光》'}
              </button>
              <div className="flex items-center justify-between text-[12px]">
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
                  className="flex-1 min-w-0 h-11 px-3.5 ios-search-field text-[15px] font-mono tracking-widest"
                />
                <button
                  type="button"
                  disabled={sendingCode || cooldown > 0}
                  onClick={() => void handleSendCode('reset')}
                  className="px-3.5 h-11 rounded-[10px] bg-[#FF9500]/15 text-[#C96B00] text-[13px] font-bold shrink-0 disabled:opacity-50"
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
                className="w-full h-11 rounded-[12px] bg-[#FF9500] text-white text-[15px] font-bold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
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
                className="w-full h-11 rounded-[12px] bg-[#07C160] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
              >
                <MessageCircle className="w-4 h-4" />
                微信官方一键授权登录
              </a>
            </div>
          )}

          {notice && (
            <p
              className={`text-[12.5px] font-semibold text-center ${
                notice.ok ? 'text-[#248A3D]' : 'text-[#FF3B30]'
              }`}
            >
              {notice.text}
            </p>
          )}
        </section>

        {/* Exempt Public / Teacher Shortcuts */}
        <div className="flex items-center justify-center gap-5 text-[12.5px] font-medium text-[var(--text-muted)]">
          <Link to="/download" className="inline-flex items-center gap-1 text-[#007AFF] active:opacity-60">
            <Download className="w-3.5 h-3.5" /> 下载手机 App
          </Link>
          <span>·</span>
          <Link to="/teacher" className="inline-flex items-center gap-1 text-[var(--text-secondary)] active:opacity-60">
            <Shield className="w-3.5 h-3.5" /> 老师教研后台
          </Link>
        </div>
      </div>
    </div>
  );
};
