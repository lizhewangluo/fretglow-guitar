import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Lock,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Upload,
  RefreshCw,
  BookOpen,
  Users,
  CalendarCheck,
  Store,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS } from '../data/songs';
import {
  createHomeworkAssignment,
  deleteHomeworkAssignment,
  fetchBookingsAdmin,
  fetchHomeworkList,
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
import { IosSegmentedControl, IosSquircleIcon } from '../components/IosPrimitives';
import { describeApiTarget, getCustomApiBase, setCustomApiBase } from '../services/apiBase';

const PIN_SESSION_KEY = 'fretglow_teacher_pin_v1';

export const TeacherAdminPage: React.FC = () => {
  const { t, storeSettings, refreshStoreSettings, refreshHomework } = useApp();

  const [pin, setPin] = useState<string>(() => {
    try {
      return sessionStorage.getItem(PIN_SESSION_KEY) || '';
    } catch {
      return '';
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [customApiInput, setCustomApiInput] = useState(() => getCustomApiBase());
  const didAutoLoginRef = useRef(false);

  const [tab, setTab] = useState<'homework' | 'bookings' | 'roster' | 'growth' | 'store'>('growth');
  const [homeworks, setHomeworks] = useState<CloudHomeworkItem[]>([]);
  const [bookings, setBookings] = useState<CloudBookingItem[]>([]);
  const [students, setStudents] = useState<CloudStudentSummary[]>([]);
  const [growthUsers, setGrowthUsers] = useState<PublicUnifiedUser[]>([]);
  const [growthStats, setGrowthStats] = useState<GrowthAdminStats | null>(null);
  const [growthFilter, setGrowthFilter] = useState<'all' | 'pending' | 'friend' | 'ambassador'>('all');
  const [passcodesInput, setPasscodesInput] = useState('JY2026,0319,VIP888,FLINING,DY2026,LS2026,VIP666,JIAYIN');
  const [dailyFreeInput, setDailyFreeInput] = useState(2);
  const [bonusDaysInput, setBonusDaysInput] = useState(3);
  const [ambassadorInput, setAmbassadorInput] = useState(3);
  const [toast, setToast] = useState<string | null>(null);

  // New Homework Form
  const [hwClassCode, setHwClassCode] = useState('JIAYIN2026');
  const [hwSongId, setHwSongId] = useState(CURATED_SONGS[0].id);
  const [hwTitle, setHwTitle] = useState('');
  const [hwBpm, setHwBpm] = useState(76);
  const [hwDue, setHwDue] = useState('本周日');
  const [hwNote, setHwNote] = useState('');

  // Store Settings Form
  const [storeForm, setStoreForm] = useState<StoreSettings>(storeSettings);

  useEffect(() => {
    setStoreForm(storeSettings);
  }, [storeSettings]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const loadAllAdminData = useCallback(
    async (activePin: string): Promise<boolean> => {
      setLoading(true);
      setAuthError(null);
      try {
        const bk = await fetchBookingsAdmin(activePin);
        if (!bk.ok) {
          setAuthError(bk.error || '老师管理口令不正确');
          setUnlocked(false);
          return false;
        }
        const [hws, ros, gr] = await Promise.all([
          fetchHomeworkList('ALL', activePin),
          fetchStudentRosterAdmin(activePin),
          fetchGrowthAdmin(activePin),
        ]);
        setBookings(bk.items);
        setHomeworks(hws);
        setStudents(ros.students);
        if (gr.ok) {
          setGrowthUsers(gr.users);
          setGrowthStats(gr.stats || null);
          if (gr.policy) {
            setPasscodesInput(gr.policy.friendPasscodes.join(','));
            setDailyFreeInput(gr.policy.dailyFreeRevives);
            setBonusDaysInput(gr.policy.referralBonusDays);
            setAmbassadorInput(gr.policy.ambassadorThreshold);
          }
        }
        setUnlocked(true);
        try {
          sessionStorage.setItem(PIN_SESSION_KEY, activePin);
        } catch {
          /* ignore */
        }
        return true;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (didAutoLoginRef.current) return;
    didAutoLoginRef.current = true;
    if (pin) {
      void loadAllAdminData(pin);
    }
  }, [pin, loadAllAdminData]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const clean = pinInput.trim();
    if (!clean) return;
    setPin(clean);
    await loadAllAdminData(clean);
  };

  const handlePublishHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    const pickedSong = CURATED_SONGS.find((s) => s.id === hwSongId) || CURATED_SONGS[0];
    const finalTitle = hwTitle.trim() || `本周必练：《${pickedSong.title}》`;
    const res = await createHomeworkAssignment(pin, {
      classCode: hwClassCode.trim().toUpperCase() || 'JIAYIN2026',
      title: finalTitle,
      songId: pickedSong.id,
      songKey: pickedSong.key,
      targetBpm: hwBpm,
      noteZh: hwNote.trim() || '先用 70% 速度跟弹两遍，做到换和弦不断拍、1 弦不哑音！',
      dueDate: hwDue.trim() || '本周日',
    });
    if (res.ok && res.item) {
      setHomeworks((prev) => [res.item!, ...prev]);
      setHwTitle('');
      setHwNote('');
      showToast('已发布到云端！绑定该班级口令的学员马上可见');
      void refreshHomework();
    } else {
      showToast(res.error || '发布失败');
    }
  };

  const handleToggleUserFriend = async (userId: string, nextFriend: boolean) => {
    const res = await adminSetUserFriend(pin, userId, nextFriend);
    if (res.ok && res.user) {
      setGrowthUsers((prev) => prev.map((x) => (x.userId === userId ? res.user! : x)));
      showToast(nextFriend ? '已认证为「佳茵好友」，学员端自动解锁复活特权' : '已取消该账号好友标记');
    } else {
      showToast(res.error || '操作失败');
    }
  };

  const handleSaveGrowthPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const codes = passcodesInput
      .split(/[,，\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const res = await adminUpdateGrowthPolicy(pin, {
      friendPasscodes: codes.length ? codes : ['JY2026', '0319', 'VIP888', 'FLINING'],
      dailyFreeRevives: dailyFreeInput,
      referralBonusDays: bonusDaysInput,
      ambassadorThreshold: ambassadorInput,
      shareUnlocksDailyUnlimited: true,
    } as Partial<GrowthPolicyAdmin>);
    if (res.ok) {
      showToast('裂变与复活规则已实时生效！');
    } else {
      showToast(res.error || '保存规则失败');
    }
  };

  const handleDeleteHomework = async (id: string) => {
    const res = await deleteHomeworkAssignment(pin, id);
    if (res.ok) {
      setHomeworks((prev) => prev.filter((x) => x.id !== id));
      showToast('已下架该条作业');
      void refreshHomework();
    }
  };

  const handleBookingStatus = async (id: string, status: 'pending' | 'contacted' | 'done') => {
    const ok = await updateBookingStatus(pin, id, status);
    if (ok) {
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
      showToast('预约状态已更新');
    }
  };

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        setStoreForm((prev) => ({ ...prev, qr_image_data_url: dataUrl }));
        showToast('二维码已加载，请点击下方「保存到云端」生效');
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveStoreSettings(pin, storeForm);
    if (res.ok) {
      await refreshStoreSettings();
      showToast('门店信息与二维码已同步全端！');
    } else {
      showToast(res.error || '保存失败');
    }
  };

  if (!unlocked) {
    return (
      <div className="space-y-5 max-w-md mx-auto pt-4">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <IosSquircleIcon bg="#5856D6" size="lg">
              <Lock className="w-5 h-5" />
            </IosSquircleIcon>
          </div>
          <h1 className="text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
            {t('佳茵乐器 · 老师教研后台', 'Teacher Admin Console')}
          </h1>
          <p className="text-[13px] text-[var(--text-muted)]">
            {t('管理每周班级作业、家长到店预约、学员打卡榜与门店战报二维码', 'Manage weekly homework, bookings, student roster & store QR')}
          </p>
        </div>

        <form onSubmit={(e) => void handleUnlock(e)} className="ios-group p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--text-secondary)]">
              {t('老师管理口令', 'Teacher Admin PIN')}
            </label>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder={t('默认初始口令：JIAYIN8888', 'Default PIN: JIAYIN8888')}
              className="w-full h-11 px-3.5 ios-search-field text-[15px] font-mono"
            />
          </div>
          {authError && (
            <div className="rounded-[10px] bg-[#FF3B30]/10 border border-[#FF3B30]/25 px-3 py-2 text-[12.5px] leading-relaxed font-medium text-[#FF3B30]">
              {authError}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold active:opacity-80 disabled:opacity-60"
          >
            {loading ? t('验证中…', 'Verifying...') : t('进入教研后台', 'Unlock Console')}
          </button>
          <div className="space-y-2 pt-1">
            <p className="text-[11px] text-[var(--text-muted)] text-center">
              当前云端接口：<span className="font-mono">{describeApiTarget()}</span>
            </p>
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowApiConfig((v) => !v)}
                className="text-[11.5px] font-medium text-[var(--accent)]"
              >
                {showApiConfig ? '收起自定义域名设置' : '国内直连受限？配置自定义云端域名'}
              </button>
            </div>
            {showApiConfig && (
              <div className="pt-1 space-y-2">
                <input
                  type="url"
                  value={customApiInput}
                  onChange={(e) => setCustomApiInput(e.target.value)}
                  placeholder="例如：https://app.jiayinmusic.top（留空恢复默认）"
                  className="w-full h-10 px-3 ios-search-field text-[13px] font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    const saved = setCustomApiBase(customApiInput);
                    setCustomApiInput(saved);
                    setAuthError(null);
                    setShowApiConfig(false);
                  }}
                  className="w-full h-9 rounded-[10px] bg-[var(--bg-muted)] text-[var(--text-primary)] text-[13px] font-semibold"
                >
                  保存接口地址
                </button>
              </div>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] text-center">
            {t('提示：后续可通过 Cloudflare Pages 环境变量 TEACHER_ADMIN_PIN 随时修改专属口令', 'Override PIN anytime via Cloudflare secret TEACHER_ADMIN_PIN')}
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
            {t('佳茵教研后台', 'Teacher Console')}
          </h1>
          <p className="text-[12px] text-[var(--text-muted)]">
            Cloudflare D1 云端实时同步 · {homeworks.length} 条作业 · {bookings.length} 条预约 · {students.length} 位学员
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAllAdminData(pin)}
          className="w-9 h-9 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] inline-flex items-center justify-center active:opacity-60"
          aria-label="刷新数据"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-[12px] bg-[#34C759]/15 text-[#34C759] text-[13px] font-semibold text-center">
          {toast}
        </div>
      )}

      <IosSegmentedControl
        size="sm"
        value={tab}
        onChange={setTab}
        options={[
          {
            value: 'growth',
            label: `好友/裂变${growthStats?.pendingCount ? ` (${growthStats.pendingCount}待审)` : ` (${growthUsers.length})`}`,
          },
          { value: 'homework', label: `作业 (${homeworks.length})` },
          { value: 'bookings', label: `预约 (${bookings.length})` },
          { value: 'roster', label: `打卡 (${students.length})` },
          { value: 'store', label: '门店/码' },
        ]}
      />

      {/* 0. Unified Users, Friend Verification & Fission Growth Panel */}
      {tab === 'growth' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="ios-group p-3 text-center">
              <div className="text-[20px] font-bold text-[var(--text-primary)]">{growthStats?.totalUsers ?? growthUsers.length}</div>
              <div className="text-[11px] text-[var(--text-muted)]">双端总账号</div>
            </div>
            <div className="ios-group p-3 text-center">
              <div className="text-[20px] font-bold text-[#34C759]">{growthStats?.friendCount ?? 0}</div>
              <div className="text-[11px] text-[var(--text-muted)]">已认证好友</div>
            </div>
            <div className="ios-group p-3 text-center">
              <div className="text-[20px] font-bold text-[#FF3B30]">{growthStats?.pendingCount ?? 0}</div>
              <div className="text-[11px] text-[var(--text-muted)]">待审好友申请</div>
            </div>
            <div className="ios-group p-3 text-center">
              <div className="text-[20px] font-bold text-[#FF9500]">
                {growthStats?.totalReferrals ?? 0} / {growthStats?.totalShares ?? 0}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">真拉新 / 晒海报</div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                ['all', `全部 (${growthUsers.length})`],
                ['pending', `待审申请 (${growthUsers.filter((u) => u.friendStatus === 'pending' && !u.isFriend).length})`],
                ['friend', `已认证好友 (${growthUsers.filter((u) => u.isFriend).length})`],
                ['ambassador', `推广大使 (${growthUsers.filter((u) => u.ambassadorLevel >= 1).length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setGrowthFilter(k)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition ${
                  growthFilter === k
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <section className="ios-group divide-y divide-[var(--ios-separator)] overflow-hidden">
            {growthUsers
              .filter((u) => {
                if (growthFilter === 'pending') return u.friendStatus === 'pending' && !u.isFriend;
                if (growthFilter === 'friend') return u.isFriend;
                if (growthFilter === 'ambassador') return u.ambassadorLevel >= 1;
                return true;
              })
              .map((u) => (
                <div key={u.userId} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[14px] font-bold text-[var(--text-primary)] truncate">
                        {u.displayName}
                      </span>
                      {u.ambassadorLevel >= 1 ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#FF9500]/15 text-[#FF9500] text-[10px] font-bold">
                          👑 推广大使
                        </span>
                      ) : u.isFriend ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#34C759]/15 text-[#248A3D] text-[10px] font-bold">
                          💚 佳茵好友
                        </span>
                      ) : u.friendStatus === 'pending' ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#FF3B30]/15 text-[#FF3B30] text-[10px] font-bold">
                          ⏳ 待审核好友
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-full bg-black/5 text-[var(--text-muted)] text-[10px] font-semibold">
                          未认证
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">#{u.inviteCode}</span>
                    </div>
                    <div className="text-[12px] text-[var(--text-secondary)] flex flex-wrap gap-x-3 gap-y-0.5">
                      {u.email && <span>📧 {u.email}</span>}
                      {u.phone && <span>📱 {u.phone}</span>}
                      {(u.friendAppliedWechat || u.wechatId) && (
                        <span>💬 微信：{u.friendAppliedWechat || u.wechatId}</span>
                      )}
                      <span>🎯 拉新 {u.invitedCount} 人 · 晒图 {u.reviveStatus.totalShares} 次 · 复活 {u.reviveStatus.totalRevives} 次</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleUserFriend(u.userId, !u.isFriend)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-bold active:opacity-75 ${
                      u.isFriend
                        ? 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                        : 'bg-[#34C759] text-white'
                    }`}
                  >
                    {u.isFriend ? '撤销好友' : '✅ 设为好友'}
                  </button>
                </div>
              ))}
            {growthUsers.length === 0 && (
              <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">
                暂无统一账号注册记录，学员在《指板光》或《词海擂台》登录后会实时出现在这里。
              </div>
            )}
          </section>

          <form onSubmit={(e) => void handleSaveGrowthPolicy(e)} className="ios-group p-4 space-y-3">
            <div className="text-[14px] font-bold text-[var(--text-primary)]">
              复活与裂变规则实时配置
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                好友秒认证口令（英文逗号分隔，不区分大小写）
              </span>
              <input
                value={passcodesInput}
                onChange={(e) => setPasscodesInput(e.target.value)}
                className="w-full h-10 px-3 ios-search-field text-[13px] font-mono"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">好友每日免费复活</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={dailyFreeInput}
                  onChange={(e) => setDailyFreeInput(Number(e.target.value) || 0)}
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">邀1人送免分享天</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={bonusDaysInput}
                  onChange={(e) => setBonusDaysInput(Number(e.target.value) || 3)}
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">大使拉新人数门槛</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={ambassadorInput}
                  onChange={(e) => setAmbassadorInput(Number(e.target.value) || 3)}
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full h-10 rounded-[11px] bg-[var(--accent)] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              保存裂变规则到云端
            </button>
          </form>
        </div>
      )}

      {/* 1. Homework Publisher & List */}
      {tab === 'homework' && (
        <div className="space-y-5">
          <div>
            <div className="ios-section-header">下发新作业到班级</div>
            <form onSubmit={(e) => void handlePublishHomework(e)} className="ios-group p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">班级口令</span>
                  <input
                    value={hwClassCode}
                    onChange={(e) => setHwClassCode(e.target.value)}
                    placeholder="JIAYIN2026"
                    className="w-full h-10 px-3 ios-search-field text-[14px] font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">截止时间</span>
                  <input
                    value={hwDue}
                    onChange={(e) => setHwDue(e.target.value)}
                    placeholder="本周日"
                    className="w-full h-10 px-3 ios-search-field text-[14px]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">关联曲库曲目</span>
                <select
                  value={hwSongId}
                  onChange={(e) => {
                    setHwSongId(e.target.value);
                    const s = CURATED_SONGS.find((x) => x.id === e.target.value);
                    if (s) setHwBpm(s.bpm);
                  }}
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                >
                  {CURATED_SONGS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.key} 调 · {s.bpm} BPM)
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="col-span-2 space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">作业标题（留空自动用曲名）</span>
                  <input
                    value={hwTitle}
                    onChange={(e) => setHwTitle(e.target.value)}
                    placeholder="如：本周主曲《成都》前奏稳拍"
                    className="w-full h-10 px-3 ios-search-field text-[14px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">目标 BPM</span>
                  <input
                    type="number"
                    min={40}
                    max={180}
                    value={hwBpm}
                    onChange={(e) => setHwBpm(Number(e.target.value) || 76)}
                    className="w-full h-10 px-3 ios-search-field text-[14px] tabular-nums"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">老师叮嘱 / 练琴要点</span>
                <textarea
                  rows={2}
                  value={hwNote}
                  onChange={(e) => setHwNote(e.target.value)}
                  placeholder="例：重点练习 C→G 锚点换和弦，先开 70% 越练越快，录完打卡战报发班级群"
                  className="w-full p-3 ios-search-field text-[14px]"
                />
              </label>

              <button
                type="submit"
                className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
              >
                <Plus className="w-4 h-4" />
                立即发布给全班学员
              </button>
            </form>
          </div>

          <div>
            <div className="ios-section-header">当前生效作业（{homeworks.length}）</div>
            <section className="ios-group overflow-hidden">
              {homeworks.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">暂无已发布作业</div>
              ) : (
                homeworks.map((hw, idx) => (
                  <div key={hw.id} className="px-4 py-3 flex items-start justify-between gap-3 relative">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold font-mono">
                          {hw.classCode}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {hw.songKey} 调 · {hw.targetBpm} BPM · {hw.dueDate}
                        </span>
                      </div>
                      <div className="text-[15px] font-semibold text-[var(--text-primary)] mt-1">{hw.title}</div>
                      {hw.noteZh && <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{hw.noteZh}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteHomework(hw.id)}
                      className="w-8 h-8 rounded-full text-[var(--text-muted)] hover:text-[#FF3B30] inline-flex items-center justify-center shrink-0"
                      aria-label="删除作业"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {idx < homeworks.length - 1 && <span className="ios-hairline-bottom" style={{ left: '16px' }} />}
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      )}

      {/* 2. Store Bookings List */}
      {tab === 'bookings' && (
        <div>
          <div className="ios-section-header">家长/琴友到店预约名单（最新 60 条）</div>
          <section className="ios-group overflow-hidden">
            {bookings.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[var(--text-muted)] space-y-2">
                <CalendarCheck className="w-7 h-7 mx-auto opacity-40" />
                <div>还没有到店预约记录，家长在 App 提交预约后会实时出现在这里。</div>
              </div>
            ) : (
              bookings.map((bk, idx) => (
                <div key={bk.id} className="px-4 py-3.5 space-y-2 relative">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)]">{bk.service_label}</div>
                      <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                        学员：{bk.student_note} · 联系：{bk.contact}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {new Date(bk.created_at).toLocaleString('zh-CN')} · {bk.id}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        bk.status === 'done'
                          ? 'bg-[#34C759]/15 text-[#34C759]'
                          : bk.status === 'contacted'
                            ? 'bg-[#007AFF]/15 text-[#007AFF]'
                            : 'bg-[#FF9500]/15 text-[#FF9500]'
                      }`}
                    >
                      {bk.status === 'done' ? '已到店' : bk.status === 'contacted' ? '已联系' : '待跟进'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleBookingStatus(bk.id, 'contacted')}
                      className="px-3 py-1 rounded-[8px] bg-[var(--bg-soft)] text-[12px] font-medium text-[var(--ios-blue)]"
                    >
                      标为已联系
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBookingStatus(bk.id, 'done')}
                      className="px-3 py-1 rounded-[8px] bg-[var(--bg-soft)] text-[12px] font-medium text-[#34C759]"
                    >
                      标为已到店
                    </button>
                  </div>
                  {idx < bookings.length - 1 && <span className="ios-hairline-bottom" style={{ left: '16px' }} />}
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* 3. Student Cloud Practice Leaderboard */}
      {tab === 'roster' && (
        <div>
          <div className="ios-section-header">云端同步学员练琴榜</div>
          <section className="ios-group overflow-hidden">
            {students.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[var(--text-muted)] space-y-2">
                <Users className="w-7 h-7 mx-auto opacity-40" />
                <div>学员在「我的」页登录或绑定班级口令练琴后，打卡时长将自动同步至此。</div>
              </div>
            ) : (
              students.map((st, idx) => (
                <div key={st.student_id} className="px-4 py-3 flex items-center justify-between gap-3 relative">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-bold inline-flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                          {st.display_name}
                        </span>
                        {st.class_code && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-soft)] text-[10px] font-mono text-[var(--text-muted)]">
                            {st.class_code}
                          </span>
                        )}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        连胜 {st.streak_days} 天 · 本周 {st.sessions_this_week} 次 · 体检全绿 {st.checkups_passed} 次
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[15px] font-bold text-[var(--accent)] tabular-nums">
                      {Math.round(st.total_minutes)} min
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] inline-flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" />
                      {new Date(st.updated_at).toLocaleDateString('zh-CN')}
                    </div>
                  </div>
                  {idx < students.length - 1 && <span className="ios-hairline-bottom" style={{ left: '56px' }} />}
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* 4. Store Info & Real WeChat QR Manager */}
      {tab === 'store' && (
        <form onSubmit={(e) => void handleSaveStore(e)} className="space-y-4">
          <div className="ios-section-header">佳茵乐器真实门店信息 & 战报二维码（实时同步全端）</div>
          <section className="ios-group p-4 space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">对外展示地区与品牌抬头</span>
              <input
                value={storeForm.store_region}
                onChange={(e) => setStoreForm({ ...storeForm, store_region: e.target.value })}
                placeholder="河北省邢台市临城县 · 佳茵乐器"
                className="w-full h-10 px-3 ios-search-field text-[14px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">门店详细地址（印在战报和预约页）</span>
              <input
                value={storeForm.store_address}
                onChange={(e) => setStoreForm({ ...storeForm, store_address: e.target.value })}
                placeholder="如：临城县岐山湖大道 XX 号佳茵乐器"
                className="w-full h-10 px-3 ios-search-field text-[14px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">门店微信号</span>
                <input
                  value={storeForm.wechat_id}
                  onChange={(e) => setStoreForm({ ...storeForm, wechat_id: e.target.value })}
                  placeholder="微信号（选填）"
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">联系电话</span>
                <input
                  value={storeForm.phone}
                  onChange={(e) => setStoreForm({ ...storeForm, phone: e.target.value })}
                  placeholder="手机号/座机（选填）"
                  className="w-full h-10 px-3 ios-search-field text-[14px]"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">预约页引导语</span>
              <textarea
                rows={2}
                value={storeForm.notice_zh}
                onChange={(e) => setStoreForm({ ...storeForm, notice_zh: e.target.value })}
                className="w-full p-3 ios-search-field text-[14px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">默认二维码跳转网址（未上传微信码时使用）</span>
              <input
                value={storeForm.qr_target_url}
                onChange={(e) => setStoreForm({ ...storeForm, qr_target_url: e.target.value })}
                placeholder="https://app.031988.xyz"
                className="w-full h-10 px-3 ios-search-field text-[14px]"
              />
            </label>

            {/* Upload Custom Store WeChat QR Image */}
            <div className="pt-2 border-t border-[var(--ios-separator)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-[var(--accent)]" />
                  上传门店微信二维码（自动印进所有打卡战报）
                </span>
                {storeForm.qr_image_data_url && (
                  <button
                    type="button"
                    onClick={() => setStoreForm({ ...storeForm, qr_image_data_url: '' })}
                    className="text-[12px] text-[#FF3B30] font-medium"
                  >
                    恢复默认网址码
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                {storeForm.qr_image_data_url ? (
                  <img
                    src={storeForm.qr_image_data_url}
                    alt="门店二维码预览"
                    className="w-20 h-20 rounded-[10px] border border-[var(--border-subtle)] bg-white p-1 object-contain"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-[10px] bg-[var(--bg-soft)] flex items-center justify-center text-[11px] text-[var(--text-muted)] text-center px-1">
                    当前使用网址二维码
                  </div>
                )}
                <label className="flex-1 h-11 rounded-[11px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <input type="file" accept="image/*" onChange={handleQrFileUpload} className="hidden" />
                  <Upload className="w-4 h-4" />
                  选择微信二维码图片
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
            >
              <CheckCircle2 className="w-4 h-4" />
              保存到云端并立即生效
            </button>
          </section>
        </form>
      )}

      {/* Subtle footer helper */}
      <p className="text-[11px] text-[var(--text-muted)] text-center flex items-center justify-center gap-1">
        <BookOpen className="w-3 h-3" />
        <span>所有修改实时写入 Cloudflare D1，学员刷新即同步。</span>
      </p>
    </div>
  );
};
