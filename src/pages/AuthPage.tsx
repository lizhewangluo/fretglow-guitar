import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Smartphone,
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
  Shield,
  Download,
  Swords,
  Copy,
  Check,
  KeyRound,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { guitarSynth, type GuitarVoice } from '../audio/guitarSynth';
import { IosListRow, IosSegmentedControl, IosSquircleIcon, IosSwitch } from '../components/IosPrimitives';
import {
  buildPersonalReferralUrl,
  fetchWechatOauthStatus,
  getWechatOauthStartUrl,
} from '../services/unifiedAuth';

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
    authLoading,
    loginCloud,
    refreshAuthUser,
    verifyFriendCode,
    applyFriendByWechat,
    openWordPkWithSso,
    logout,
    toggleDemoPro,
    setPosterOpen,
    setStoreModalOpen,
    storeSettings,
    lastCloudSyncAt,
    syncingCloud,
    syncCloudNow,
  } = useApp();

  const [tab, setTab] = useState<'wechat' | 'phone' | 'student'>('wechat');
  const [phone, setPhone] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [wechatId, setWechatId] = useState('');
  const [wechatName, setWechatName] = useState('');
  const [wechatOauthConfigured, setWechatOauthConfigured] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [studentName, setStudentName] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Friend verification & referral sharing controls
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [applyWechatInput, setApplyWechatInput] = useState('');
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendMsg, setFriendMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    void fetchWechatOauthStatus().then((st) => setWechatOauthConfigured(st.configured));
  }, []);

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      /* ignore */
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2200);
  };

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 7) {
      setNotice({ ok: false, text: '请输入正确的手机号（至少 7 位数字）' });
      return;
    }
    const res = await loginCloud({
      mode: 'phone',
      phone: cleanPhone,
      displayName: phoneName.trim() || undefined,
    });
    if (res.ok) {
      setNotice({
        ok: true,
        text: res.referralApplied
          ? '登录成功！已获得受邀首局免费复活体验券，且与《词海擂台》账号自动互通'
          : '登录成功！《指板光》与《词海擂台》已自动打通免重复登录',
      });
    } else {
      setNotice({ ok: false, text: res.error || '登录失败，请稍后重试' });
    }
  };

  const handleWechatQuickLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!wechatId.trim() && !wechatName.trim()) {
      setNotice({ ok: false, text: '请输入您的微信号或微信昵称' });
      return;
    }
    const res = await loginCloud({
      mode: 'wechat',
      wechatId: wechatId.trim() || undefined,
      displayName: wechatName.trim() || wechatId.trim(),
    });
    if (res.ok) {
      setNotice({
        ok: true,
        text: '微信账号登录成功！与《词海擂台》共享好友复活特权与云端进度',
      });
    } else {
      setNotice({ ok: false, text: res.error || '登录失败，请稍后重试' });
    }
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!classCode.trim()) {
      setNotice({ ok: false, text: '请输入班级口令（示例：JIAYIN2026）' });
      return;
    }
    const res = await loginCloud({
      mode: 'student',
      displayName: studentName.trim() || '佳茵学员',
      classCode: classCode.trim().toUpperCase(),
    });
    if (res.ok) {
      setNotice({ ok: true, text: '佳茵学员认证成功！已自动同步好友复活特权与每周作业' });
    } else {
      setNotice({ ok: false, text: res.error || '验证失败，请核对口令' });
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
        setFriendMsg({ ok: true, text: '🎉 恭喜认证「佳茵好友」！《词海擂台》复活特权与全年级词库已同步开通' });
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

      {/* Apple ID-Style Profile Banner */}
      <section className="ios-group p-4 flex items-center gap-3.5">
        <div
          className="w-14 h-14 rounded-full shrink-0 flex items-center justify-center text-white"
          style={{
            background: user.loggedIn
              ? 'linear-gradient(145deg, #FA2D48 0%, #FF6B5B 100%)'
              : 'linear-gradient(145deg, #8E8E93 0%, #636366 100%)',
          }}
        >
          <User className="w-7 h-7" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[19px] font-semibold text-[var(--text-primary)] truncate">
              {user.loggedIn ? user.displayName : t('未登录琴友', 'Guest Guitarist')}
            </span>
            {user.loggedIn && (user.ambassadorLevel || 0) >= 1 ? (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FF9500]/15 text-[#FF9500] text-[11px] font-bold">
                <Crown className="w-3 h-3" /> 推广大使
              </span>
            ) : user.loggedIn && user.isFriend ? (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#34C759]/15 text-[#248A3D] text-[11px] font-bold">
                <CheckCircle2 className="w-3 h-3" /> 佳茵好友
              </span>
            ) : user.isPro ? (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FF9500]/15 text-[#FF9500] text-[11px] font-semibold">
                <Crown className="w-3 h-3" /> Pro
              </span>
            ) : null}
          </div>
          <p className="text-[13px] text-[var(--text-muted)] truncate mt-0.5">
            {user.loggedIn
              ? user.reviveStatus?.badgeText ||
                (user.studentClassCode
                  ? `佳茵在读学员 · ${user.studentClassCode}`
                  : user.wechatId
                    ? `微信：${user.wechatId}`
                    : user.phone || '佳茵统一账号')
              : t('登录后与《词海擂台》双端互通，解锁云端同步', 'Sign in to sync across FretGlow & Word PK')}
          </p>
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

          {/* OLED Dark Mode iOS Switch */}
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

          {/* Cross-App Discovery: Word PK Arena */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="linear-gradient(135deg, #FF9500 0%, #FF3B30 100%)">
                <Swords className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title={t('家有小学生？免费玩《词海擂台》', 'Word PK Arena (Grades 1–6)')}
            subtitle={t('拍课本 3 秒背英语单词 + 数学速算 PK，支持客厅投屏', 'Photo vocab OCR & math battles')}
            value={user.loggedIn ? t('免登直达', 'SSO') : t('免费', 'Free')}
            onClick={openWordPkWithSso}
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
            subtitle={t('安卓 APK、iPhone 桌面版与 IPA 安装包', 'Android APK, iOS PWA & IPA')}
            value="v2.1"
            onClick={() => navigate('/download')}
            chevron
          />

          {/* Teacher Admin Console */}
          <IosListRow
            icon={
              <IosSquircleIcon bg="#5856D6">
                <Shield className="w-4 h-4" />
              </IosSquircleIcon>
            }
            title={t('佳茵老师教研后台', 'Teacher Admin Console')}
            subtitle={t('下发每周作业、查看预约名单与门店二维码', 'Homework, bookings & store QR')}
            onClick={() => navigate('/teacher')}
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
                  <Sparkles className="w-4 h-4 text-[#FF9500]" />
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
                  {user.reviveStatus?.badgeText || (user.isFriend ? '💚 佳茵好友' : '🔒 未认证好友')}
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

              {!user.isFriend && (
                <div className="rounded-[12px] bg-[#34C759]/8 border border-[#34C759]/25 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-bold text-[#248A3D]">
                      💚 加冯老师微信（{storeSettings.wechat_id || 'Flining1990'}）认证好友
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText('wx', storeSettings.wechat_id || 'Flining1990')}
                      className="px-2.5 py-1 rounded-full bg-[#34C759] text-white text-[11px] font-bold"
                    >
                      {copiedKey === 'wx' ? '已复制' : '复制微信号'}
                    </button>
                  </div>
                  <form onSubmit={(e) => void handleVerifyFriendCode(e)} className="flex gap-2">
                    <input
                      value={friendCodeInput}
                      onChange={(e) => setFriendCodeInput(e.target.value)}
                      placeholder="输入冯老师发的好友口令（秒认证）"
                      className="flex-1 h-9 px-3 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px] uppercase"
                    />
                    <button
                      type="submit"
                      disabled={friendBusy}
                      className="px-3 h-9 rounded-[10px] bg-[#007AFF] text-white text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> 认证
                    </button>
                  </form>
                  <form onSubmit={(e) => void handleApplyFriend(e)} className="flex gap-2">
                    <input
                      value={applyWechatInput}
                      onChange={(e) => setApplyWechatInput(e.target.value)}
                      placeholder={user.wechatId ? `您的微信号：${user.wechatId}` : '或填自己微信号，让老师后台一键通过'}
                      className="flex-1 h-9 px-3 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px]"
                    />
                    <button
                      type="submit"
                      disabled={friendBusy}
                      className="px-3 h-9 rounded-[10px] bg-[#34C759] text-white text-[12px] font-bold shrink-0"
                    >
                      {user.friendStatus === 'pending' ? '审核中' : '我已添加'}
                    </button>
                  </form>
                  {friendMsg && (
                    <p className={`text-[12px] font-medium ${friendMsg.ok ? 'text-[#248A3D]' : 'text-[#FF3B30]'}`}>
                      {friendMsg.text}
                    </p>
                  )}
                </div>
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
                icon={
                  <IosSquircleIcon bg="#FF9500">
                    <Crown className="w-4 h-4" />
                  </IosSquircleIcon>
                }
                title={t('Pro 会员权益预览', 'Preview Pro Entitlement')}
                right={<IosSwitch checked={user.isPro} onChange={toggleDemoPro} ariaLabel="Pro 权益" />}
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
            <div className="rounded-[12px] bg-[var(--accent-soft)]/60 px-3 py-2 text-[12px] text-[var(--text-secondary)]">
              一次登录，<strong>《指板光》App 与《词海擂台》网页版自动打通</strong>，云端永久保存好友复活特权与邀请战绩。
            </div>

            <IosSegmentedControl
              size="sm"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'wechat', label: t('微信登录', 'WeChat') },
                { value: 'phone', label: t('手机号', 'Phone') },
                { value: 'student', label: t('学员口令', 'Student') },
              ]}
            />

            {tab === 'wechat' && (
              <div className="space-y-3">
                {wechatOauthConfigured ? (
                  <a
                    href={getWechatOauthStartUrl(window.location.href)}
                    className="w-full h-11 rounded-[12px] bg-[#07C160] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {t('微信官方一键授权登录', 'Continue with WeChat OAuth')}
                  </a>
                ) : (
                  <form onSubmit={(e) => void handleWechatQuickLogin(e)} className="space-y-3">
                    <input
                      value={wechatId}
                      onChange={(e) => setWechatId(e.target.value)}
                      placeholder={t('您的微信号（用于核对冯老师好友复活特权）', 'Your WeChat ID')}
                      className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                    />
                    <input
                      value={wechatName}
                      onChange={(e) => setWechatName(e.target.value)}
                      placeholder={t('微信昵称（选填，用于战绩海报展示）', 'Display nickname (optional)')}
                      className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                    />
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full h-11 rounded-[12px] bg-[#07C160] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {authLoading ? '登录中…' : t('微信快捷授权登录（双端互通）', 'Continue with WeChat')}
                    </button>
                  </form>
                )}
              </div>
            )}

            {tab === 'phone' && (
              <form onSubmit={(e) => void handlePhoneLogin(e)} className="space-y-3">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder={t('请输入 11 位中国大陆手机号', 'Mobile phone number')}
                  className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                />
                <input
                  value={phoneName}
                  onChange={(e) => setPhoneName(e.target.value)}
                  placeholder={t('您的昵称（选填，例如：小明同学）', 'Nickname (optional)')}
                  className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                />
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
                >
                  <Smartphone className="w-4 h-4" />
                  {authLoading ? '登录中…' : t('手机号一键登录（双端互通）', 'Sign in with Phone')}
                </button>
              </form>
            )}

            {tab === 'student' && (
              <form onSubmit={(e) => void handleStudentLogin(e)} className="space-y-3">
                <input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder={t('学员姓名或昵称', 'Student name')}
                  className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                />
                <input
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  placeholder={t('班级口令（示例：JIAYIN2026）', 'Class Code (JIAYIN2026)')}
                  className="w-full h-11 px-3.5 ios-search-field text-[15px] font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full h-11 rounded-[12px] bg-[#FF9500] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-60"
                >
                  <GraduationCap className="w-4 h-4" />
                  {authLoading ? '认证中…' : t('绑定佳茵在读学员（自动认证好友）', 'Verify Student Code')}
                </button>
              </form>
            )}

            {notice && (
              <p className={`text-[13px] font-medium text-center ${notice.ok ? 'text-[#248A3D]' : 'text-[#FF3B30]'}`}>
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
            t('全部 21 项分级训练、9 大工具与 106 首精校曲库永久免费', 'All 21 drills, 9 tools & 106 curated songs always free'),
            t('支持无限次 AI 拍照识谱转可跟弹曲谱与 MIDI/ChordPro 本地导入', 'AI photo-to-chart OCR + offline MIDI/ChordPro import'),
            t('佳茵乐器学员凭班级口令同步每周定制课后作业', 'Jiayin Music students sync weekly class homework via code'),
          ].map((line, i) => (
            <div key={i} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0 mt-0.5" />
              <span>{line}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};
