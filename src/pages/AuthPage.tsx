import React, { useState } from 'react';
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
} from 'lucide-react';
import { useApp } from '../services/appState';
import { guitarSynth, type GuitarVoice } from '../audio/guitarSynth';
import { IosListRow, IosSegmentedControl, IosSquircleIcon, IosSwitch } from '../components/IosPrimitives';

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
    loginDemo,
    logout,
    toggleDemoPro,
    setPosterOpen,
    setStoreModalOpen,
    lastCloudSyncAt,
    syncingCloud,
    syncCloudNow,
  } = useApp();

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
    setNotice(t('已登录本地演示账号', 'Signed in locally.'));
  };

  const handleStudentLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classCode.trim()) {
      setNotice(t('请输入班级口令（体验口令：JIAYIN2026）', 'Enter class code (demo: JIAYIN2026)'));
      return;
    }
    loginDemo({
      displayName: studentName.trim() || '佳茵学员',
      provider: 'student',
      studentClassCode: classCode.trim().toUpperCase(),
    });
    setNotice(t('已绑定佳茵学员身份，解锁 Pro 与课后作业', 'Student code verified!'));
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
          <div className="flex items-center gap-2">
            <span className="text-[19px] font-semibold text-[var(--text-primary)] truncate">
              {user.loggedIn ? user.displayName : t('未登录琴友', 'Guest Guitarist')}
            </span>
            {user.isPro && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FF9500]/15 text-[#FF9500] text-[11px] font-semibold">
                <Crown className="w-3 h-3" /> Pro
              </span>
            )}
          </div>
          <p className="text-[13px] text-[var(--text-muted)] truncate mt-0.5">
            {user.loggedIn
              ? user.studentClassCode
                ? `佳茵在读学员 · ${user.studentClassCode}`
                : user.phone || '微信快捷账号'
              : t('核心工具、曲库与训练永久免费', 'All core tools & library are free')}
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
            value={t('免费', 'Free')}
            onClick={() => window.open('https://pk.031988.xyz', '_blank', 'noopener,noreferrer')}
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
            value="v2.0"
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

      {/* Account Auth / Student Class Code */}
      <div>
        <div className="ios-section-header">{t('账号与学员绑定', 'ACCOUNT & STUDENT CODE')}</div>
        {user.loggedIn ? (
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
              title={t('退出当前账号', 'Sign Out')}
              onClick={logout}
              danger
              isLast
            />
          </section>
        ) : (
          <section className="ios-group p-4 space-y-4">
            <IosSegmentedControl
              size="sm"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'phone', label: t('手机号', 'Phone') },
                { value: 'wechat', label: t('微信', 'WeChat') },
                { value: 'student', label: t('学员口令', 'Student') },
              ]}
            />

            {tab === 'phone' && (
              <form onSubmit={handlePhoneLogin} className="space-y-3">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t('请输入 11 位中国大陆手机号', 'Mobile phone number')}
                  className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                />
                <div className="flex gap-2">
                  <input
                    value={smsCode}
                    onChange={(e) => setSmsCode(e.target.value)}
                    placeholder={t('短信验证码（演示可留空）', 'SMS code')}
                    className="flex-1 h-11 px-3.5 ios-search-field text-[15px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCodeSent(true);
                      setSmsCode('886624');
                    }}
                    className="px-3.5 h-11 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-semibold shrink-0"
                  >
                    {codeSent ? t('已填充', 'Sent') : t('获取验证码', 'Code')}
                  </button>
                </div>
                <button
                  type="submit"
                  className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
                >
                  <Smartphone className="w-4 h-4" />
                  {t('手机号一键登录', 'Sign in with Phone')}
                </button>
              </form>
            )}

            {tab === 'wechat' && (
              <div className="space-y-3 text-center py-1">
                <p className="text-[13px] text-[var(--text-secondary)]">
                  {t('已预留微信开放平台 OAuth 桥接接口，可一键体验授权状态：', 'WeChat OAuth bridge ready. Preview authorized state:')}
                </p>
                <button
                  type="button"
                  onClick={() => loginDemo({ displayName: '微信琴友', provider: 'wechat' })}
                  className="w-full h-11 rounded-[12px] bg-[#34C759] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
                >
                  <MessageCircle className="w-4 h-4" />
                  {t('微信一键授权登录', 'Continue with WeChat')}
                </button>
              </div>
            )}

            {tab === 'student' && (
              <form onSubmit={handleStudentLogin} className="space-y-3">
                <input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder={t('学员姓名或昵称', 'Student name')}
                  className="w-full h-11 px-3.5 ios-search-field text-[15px]"
                />
                <input
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  placeholder={t('班级口令（演示：JIAYIN2026）', 'Class Code (JIAYIN2026)')}
                  className="w-full h-11 px-3.5 ios-search-field text-[15px] font-mono"
                />
                <button
                  type="submit"
                  className="w-full h-11 rounded-[12px] bg-[#FF9500] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
                >
                  <GraduationCap className="w-4 h-4" />
                  {t('绑定佳茵在读学员', 'Verify Student Code')}
                </button>
              </form>
            )}

            {notice && <p className="text-[13px] font-medium text-[#34C759] text-center">{notice}</p>}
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
