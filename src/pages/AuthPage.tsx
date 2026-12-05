import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Smartphone,
  MessageCircle,
  GraduationCap,
  Crown,
  CheckCircle2,
  LogOut,
  MapPin,
} from 'lucide-react';
import { useApp } from '../services/appState';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, user, loginDemo, logout, toggleDemoPro, setStoreModalOpen } = useApp();

  const [tab, setTab] = useState<'phone' | 'wechat' | 'student'>('phone');
  const [phone, setPhone] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [studentName, setStudentName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const handlePhoneLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.trim() || '138****8888';
    loginDemo({
      displayName: `琴友 ${cleanPhone.slice(-4)}`,
      phone: cleanPhone,
      provider: 'phone',
    });
    setNotice(t('已登录本地演示账号（国内短信网关接入后自动切为云端同步）', 'Signed in locally (ready for SMS cloud backend).'));
  };

  const handleStudentLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classCode.trim()) {
      setNotice(t('请输入佳茵乐器班级口令（演示口令：JIAYIN2026）', 'Enter class code (demo: JIAYIN2026)'));
      return;
    }
    loginDemo({
      displayName: studentName.trim() || '佳茵学员',
      provider: 'student',
      studentClassCode: classCode.trim().toUpperCase(),
    });
    setNotice(t('✅ 已绑定学员身份，已解锁 Pro 体验与每周作业谱！', '✅ Student code verified!'));
  };

  return (
    <div className="space-y-5 max-w-lg mx-auto">
      <button onClick={() => navigate('/')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
        <ArrowLeft className="w-4 h-4" />
        {t('返回首页', 'Home')}
      </button>

      {user.loggedIn ? (
        <section className="surface-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-[var(--text-primary)]">{user.displayName}</h1>
                {user.isPro && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[11px] font-extrabold">
                    <Crown className="w-3 h-3" /> Pro
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {user.studentClassCode
                  ? `佳茵在读学员 · 班级口令 ${user.studentClassCode}`
                  : user.phone
                    ? `手机号：${user.phone}`
                    : '微信快捷账号'}
              </p>
            </div>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-500/10 text-rose-600 text-xs font-bold"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('退出', 'Log out')}
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-soft)] flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[var(--text-primary)]">
              {t('会员状态预览开关（研发调试用）', 'Preview Pro Entitlement Toggle')}
            </span>
            <button
              onClick={toggleDemoPro}
              className="px-3 py-1.5 rounded-full bg-[var(--accent)] text-white font-bold"
            >
              {user.isPro ? t('切回免费版', 'Switch to Free') : t('体验 Pro 权益', 'Preview Pro')}
            </button>
          </div>
        </section>
      ) : (
        <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div>
            <h1 className="text-xl font-extrabold text-[var(--text-primary)]">
              {t('登录指板光账号（国内原生架构）', 'Sign in to FretGlow')}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {t(
                '不登录也可永久免费使用核心训练、调音、体检与曲谱库；登录后可云端保存练习记录、无限管理自建谱。',
                'Core tools & drills are always free without login. Sign in to sync records & custom charts.'
              )}
            </p>
          </div>

          {/* 3 Domestic Auth Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--bg-soft)] text-xs font-bold">
            <button
              onClick={() => setTab('phone')}
              className={`py-2 rounded-xl flex items-center justify-center gap-1 ${tab === 'phone' ? 'bg-[var(--bg-card)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {t('手机号', 'Phone')}
            </button>
            <button
              onClick={() => setTab('wechat')}
              className={`py-2 rounded-xl flex items-center justify-center gap-1 ${tab === 'wechat' ? 'bg-[var(--bg-card)] text-emerald-600 shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {t('微信', 'WeChat')}
            </button>
            <button
              onClick={() => setTab('student')}
              className={`py-2 rounded-xl flex items-center justify-center gap-1 ${tab === 'student' ? 'bg-[var(--bg-card)] text-amber-600 shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              {t('学员口令', 'Student')}
            </button>
          </div>

          {tab === 'phone' && (
            <form onSubmit={handlePhoneLogin} className="space-y-3">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('请输入 11 位中国大陆手机号', 'Mobile phone number')}
                className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-soft)] text-sm font-semibold text-[var(--text-primary)]"
              />
              <div className="flex gap-2">
                <input
                  value={smsCode}
                  onChange={(e) => setSmsCode(e.target.value)}
                  placeholder={t('6 位短信验证码（演示可留空）', 'SMS code')}
                  className="flex-1 px-4 py-3 rounded-2xl bg-[var(--bg-soft)] text-sm font-semibold text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={() => { setCodeSent(true); setSmsCode('886624'); }}
                  className="px-4 py-3 rounded-2xl bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs font-extrabold text-[var(--accent)] shrink-0"
                >
                  {codeSent ? t('已填充演示码', 'Sent') : t('获取验证码', 'Get Code')}
                </button>
              </div>
              <button type="submit" className="w-full py-3 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md">
                {t('手机号一键登录', 'Sign in with Phone')}
              </button>
            </form>
          )}

          {tab === 'wechat' && (
            <div className="space-y-3 text-center py-2">
              <p className="text-xs text-[var(--text-secondary)]">
                {t('已预留微信开放平台 OAuth / 小程序 UnionID 桥接接口，当前可点击下方快速体验授权态：', 'WeChat OAuth / UnionID bridge ready. Tap below to preview authorized state:')}
              </p>
              <button
                onClick={() => loginDemo({ displayName: '微信琴友', provider: 'wechat' })}
                className="w-full py-3 rounded-full bg-emerald-600 text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                {t('微信一键授权登录（演示）', 'Continue with WeChat (Demo)')}
              </button>
            </div>
          )}

          {tab === 'student' && (
            <form onSubmit={handleStudentLogin} className="space-y-3">
              <input
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder={t('学员姓名或昵称', 'Student name')}
                className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-soft)] text-sm font-semibold text-[var(--text-primary)]"
              />
              <input
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                placeholder={t('输入班级口令（体验口令：JIAYIN2026）', 'Class Code (Demo: JIAYIN2026)')}
                className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-soft)] text-sm font-mono font-bold text-[var(--text-primary)]"
              />
              <button type="submit" className="w-full py-3 rounded-full bg-amber-500 text-white text-sm font-extrabold shadow-md">
                {t('绑定佳茵在读学员身份', 'Verify Student Class Code')}
              </button>
            </form>
          )}

          {notice && <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 text-center">{notice}</p>}
        </section>
      )}

      {/* Pro Membership Roadmap Architecture Card */}
      <section className="surface-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" />
            <h2 className="text-base font-extrabold text-[var(--text-primary)]">
              {t('指板光 Pro 会员权益架构（预留）', 'FretGlow Pro Architecture')}
            </h2>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
            {t('公测全免', 'Beta Free')}
          </span>
        </div>

        <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
          {[
            t('核心免费底座：全部 21 项训练、9 大工具（含调音/10秒体检/节拍齿轮/110+和弦）与精选曲谱永久免费', 'Always Free: All 21 drills, 9 tools & curated song library'),
            t('Pro 扩展预留：无限次 AI 拍照识谱转可跟弹曲谱、云端多端进度同步、全风格专业鼓机伴奏包', 'Pro Tier Ready: Unlimited AI Vision photo-to-chart, cloud sync & pro backing tracks'),
            t('佳茵乐器在读学员凭班级口令直接获赠 Pro 权限与老师每周布置的定制课后作业', 'Jiayin Music enrolled students receive complimentary Pro access via class code'),
          ].map((line, i) => (
            <li key={i} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <button
          onClick={() => setStoreModalOpen(true)}
          className="w-full py-2.5 rounded-2xl bg-[var(--bg-soft)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 hover:text-[var(--accent)]"
        >
          <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
          {t('河北临城本地？预约佳茵乐器免费验琴 / 线下体验课', 'Local to Lincheng? Book Free Setup Check / Trial')}
        </button>
      </section>
    </div>
  );
};
