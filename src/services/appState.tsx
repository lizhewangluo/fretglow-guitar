import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  guitarSynth,
  type BandMixerState,
  type BandScoreTrackId,
  type CountInVoiceMode,
  type GuitarVoice,
} from '../audio/guitarSynth';
import type { ChartNotationMode } from '../utils/musicDegree';
import type { DrillCategory } from '../data/drills';
import type { TabNoteEvent } from '../data/curriculumTypes';
import {
  DEFAULT_STORE_SETTINGS,
  fetchHomeworkList,
  fetchStoreSettings,
  pullStudentCloudSync,
  pushStudentCloudSync,
  type CloudHomeworkItem,
  type StoreSettings,
} from './cloudApi';
import {
  applyFriendVerification,
  bindStudentClassCode,
  buildWordPkSsoUrl,
  captureIncomingSsoAndRef,
  fetchAuthMe,
  getStoredAuthToken,
  loginByEmail,
  loginUnified,
  logoutUnified,
  registerByEmail,
  resetPasswordByEmail,
  setStoredAuthToken,
  verifyFriendPasscode,
  type PublicUnifiedUser,
  type ReviveStatus,
} from './unifiedAuth';

export type ThemeMode = 'light' | 'dark';
export type LangMode = 'zh' | 'en';

export interface UserProfile {
  loggedIn: boolean;
  userId?: string;
  displayName: string;
  email?: string;
  emailVerified?: boolean;
  phone?: string;
  wechatId?: string;
  avatarUrl?: string;
  provider?: 'email' | 'phone' | 'wechat' | 'wechat_oauth' | 'student';
  isPro: boolean;
  studentClassCode?: string;
  isFriend?: boolean;
  friendStatus?: 'none' | 'pending' | 'approved';
  friendAppliedWechat?: string;
  inviteCode?: string;
  invitedCount?: number;
  pointsBalance?: number;
  commissionBalanceCents?: number;
  totalCommissionCents?: number;
  ambassadorLevel?: number;
  freeUnlimitedUntil?: string;
  reviveStatus?: ReviveStatus;
}

export interface CustomSong {
  id: string;
  title: string;
  artist: string;
  key: string;
  bpm: number;
  timeSig: '4/4' | '3/4';
  chords: string[];
  lyrics?: string[];
  capo?: number;
  tabEvents?: TabNoteEvent[];
  createdAt: string;
}

export type PlayerViewMode = 'bandeng' | 'lyrics' | 'tab' | 'bass' | 'drums' | 'fretboard' | 'classic';

export interface SongPerformancePreset {
  playKey: string;
  capo: number;
  bpm: number;
  viewMode: PlayerViewMode;
  scoreTrack?: BandScoreTrackId;
  mixer: BandMixerState;
  splitClickChannel: boolean;
  countInVoice: CountInVoiceMode;
  btLatencyMs: number;
  updatedAt: string;
}

export interface GigSetlist {
  id: string;
  name: string;
  songIds: string[];
  updatedAt: string;
}

export type PedalAction =
  | 'play-pause'
  | 'next-measure'
  | 'prev-measure'
  | 'loop-restart'
  | 'next-song'
  | 'vol-up'
  | 'vol-down'
  | 'none';

export interface PedalMapping {
  PageDown: PedalAction;
  PageUp: PedalAction;
  ArrowRight: PedalAction;
  ArrowLeft: PedalAction;
  Enter: PedalAction;
  Space: PedalAction;
}

export const DEFAULT_PEDAL_MAPPING: PedalMapping = {
  PageDown: 'next-measure',
  PageUp: 'prev-measure',
  ArrowRight: 'next-measure',
  ArrowLeft: 'prev-measure',
  Enter: 'next-song',
  Space: 'play-pause',
};

export interface PracticeStats {
  streakDays: number;
  sessionsThisWeek: number;
  minutesByCategory: Record<DrillCategory, number>;
  completedDailyTasks: string[];
  masteredLessons: string[];
  checkupsPassed: number;
  activeDays: number[];
  customSongs: CustomSong[];
  songPresets?: Record<string, SongPerformancePreset>;
  setlists?: GigSetlist[];
  measureNotes?: Record<string, Record<number, string>>;
  pedalMapping?: PedalMapping;
}

export interface CoachContextHint {
  page: string;
  detail?: string;
}

interface AppContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  lang: LangMode;
  toggleLang: () => void;
  t: (zh: string, en: string) => string;
  voice: GuitarVoice;
  setVoice: (v: GuitarVoice) => void;
  chartNotationMode: ChartNotationMode;
  setChartNotationMode: (mode: ChartNotationMode) => void;
  user: UserProfile;
  authLoading: boolean;
  authInitialized: boolean;
  loginDemo: (params: {
    displayName: string;
    phone?: string;
    provider: 'phone' | 'wechat' | 'student';
    studentClassCode?: string;
  }) => void;
  loginCloud: (params: {
    mode: 'phone' | 'wechat' | 'student';
    phone?: string;
    wechatId?: string;
    displayName?: string;
    classCode?: string;
  }) => Promise<{ ok: boolean; error?: string; referralApplied?: boolean }>;
  registerEmailCloud: (params: {
    email: string;
    code: string;
    password: string;
    displayName?: string;
    wechatId?: string;
  }) => Promise<{ ok: boolean; error?: string; referralApplied?: boolean }>;
  loginEmailCloud: (params: {
    email: string;
    password?: string;
    code?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  resetEmailPasswordCloud: (params: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  bindStudentClass: (classCode: string) => Promise<{ ok: boolean; error?: string }>;
  refreshAuthUser: () => Promise<PublicUnifiedUser | null>;
  verifyFriendCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  applyFriendByWechat: (wechatId: string) => Promise<{ ok: boolean; error?: string }>;
  openWordPkWithSso: () => void;
  logout: () => void;
  toggleDemoPro: () => void;
  stats: PracticeStats;
  logPractice: (category: DrillCategory, minutes: number, dailyTaskId?: string) => void;
  toggleLessonMastered: (lessonId: string) => void;
  recordCheckupPass: () => void;
  addCustomSong: (song: Omit<CustomSong, 'id' | 'createdAt'>) => CustomSong;
  deleteCustomSong: (id: string) => void;
  saveSongPreset: (songId: string, preset: Omit<SongPerformancePreset, 'updatedAt'>) => void;
  deleteSongPreset: (songId: string) => void;
  saveSetlist: (setlist: { id?: string; name: string; songIds: string[] }) => GigSetlist;
  deleteSetlist: (id: string) => void;
  setMeasureNote: (songId: string, measureIdx: number, note: string) => void;
  setPedalMapping: (mapping: PedalMapping) => void;
  onboardingDismissed: boolean;
  dismissOnboarding: () => void;
  guestBannerDismissed: boolean;
  dismissGuestBanner: () => void;
  coachOpen: boolean;
  openCoach: (hint?: CoachContextHint, prefillPrompt?: string) => void;
  closeCoach: () => void;
  coachHint: CoachContextHint;
  coachPrefill: string | null;
  clearCoachPrefill: () => void;
  uploadOpen: boolean;
  setUploadOpen: (v: boolean) => void;
  posterOpen: boolean;
  setPosterOpen: (v: boolean) => void;
  storeModalOpen: boolean;
  setStoreModalOpen: (v: boolean) => void;
  // Cloud D1 Store, Homework & Sync
  storeSettings: StoreSettings;
  refreshStoreSettings: () => Promise<void>;
  cloudHomework: CloudHomeworkItem[];
  refreshHomework: () => Promise<void>;
  lastCloudSyncAt: string | null;
  syncingCloud: boolean;
  syncCloudNow: () => Promise<boolean>;
}

const STORAGE_KEY = 'fretglow_state_v1';
const STORE_CACHE_KEY = 'fretglow_store_settings_v1';

const DEFAULT_STATS: PracticeStats = {
  streakDays: 1,
  sessionsThisWeek: 0,
  minutesByCategory: { warmup: 0, rhythm: 0, ear: 0, scale: 0 },
  completedDailyTasks: [],
  masteredLessons: [],
  checkupsPassed: 0,
  activeDays: [new Date().getDay()],
  customSongs: [],
};

const DEFAULT_USER: UserProfile = {
  loggedIn: false,
  displayName: '吉他探索者',
  isPro: false,
};

function computeStudentId(u: UserProfile): string | null {
  if (!u.loggedIn) return null;
  if (u.userId && u.userId.trim()) return `uid:${u.userId.trim()}`;
  if (u.phone && u.phone.trim()) return `phone:${u.phone.trim()}`;
  if (u.studentClassCode && u.studentClassCode.trim()) {
    return `stu:${u.studentClassCode.trim().toUpperCase()}:${u.displayName.trim() || 'member'}`;
  }
  return `usr:${u.provider || 'local'}:${u.displayName.trim() || 'guest'}`;
}

function mapCloudUserToProfile(cu: PublicUnifiedUser): UserProfile {
  return {
    loggedIn: true,
    userId: cu.userId,
    displayName: cu.displayName,
    email: cu.email || undefined,
    emailVerified: cu.emailVerified,
    phone: cu.phone || undefined,
    wechatId: cu.wechatId || undefined,
    avatarUrl: cu.avatarUrl || undefined,
    provider: cu.provider,
    isPro: cu.isPro || cu.isFriend,
    studentClassCode: cu.studentClassCode || undefined,
    isFriend: cu.isFriend,
    friendStatus: cu.friendStatus,
    friendAppliedWechat: cu.friendAppliedWechat || undefined,
    inviteCode: cu.inviteCode,
    invitedCount: cu.invitedCount,
    pointsBalance: cu.pointsBalance ?? 0,
    commissionBalanceCents: cu.commissionBalanceCents ?? 0,
    totalCommissionCents: cu.totalCommissionCents ?? 0,
    ambassadorLevel: cu.ambassadorLevel,
    freeUnlimitedUntil: cu.freeUnlimitedUntil || undefined,
    reviveStatus: cu.reviveStatus,
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('fretglow_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      /* ignore */
    }
    return 'light';
  });

  const [lang, setLang] = useState<LangMode>(() => {
    try {
      const saved = localStorage.getItem('fretglow_lang');
      if (saved === 'en' || saved === 'zh') return saved;
    } catch {
      /* ignore */
    }
    return 'zh';
  });

  const [voice, setVoiceState] = useState<GuitarVoice>('acoustic');

  const [chartNotationMode, setChartNotationModeState] = useState<ChartNotationMode>(() => {
    try {
      const saved = localStorage.getItem('fretglow_chart_mode_v1');
      if (saved === 'degree' || saved === 'chord' || saved === 'dual') return saved;
    } catch {
      /* ignore */
    }
    return 'degree';
  });

  const setChartNotationMode = useCallback((mode: ChartNotationMode) => {
    setChartNotationModeState(mode);
    try {
      localStorage.setItem('fretglow_chart_mode_v1', mode);
    } catch {
      /* ignore */
    }
  }, []);

  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.user?.loggedIn && parsed.user?.userId && getStoredAuthToken()) {
          return parsed.user;
        }
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_USER;
  });

  const [stats, setStats] = useState<PracticeStats>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.stats) return { ...DEFAULT_STATS, ...parsed.stats };
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_STATS;
  });

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => {
    try {
      const raw = localStorage.getItem(STORE_CACHE_KEY);
      if (raw) return { ...DEFAULT_STORE_SETTINGS, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    return DEFAULT_STORE_SETTINGS;
  });

  const [cloudHomework, setCloudHomework] = useState<CloudHomeworkItem[]>([]);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authInitialized, setAuthInitialized] = useState(false);

  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fretglow_onboard_done') === '1';
    } catch {
      return false;
    }
  });
  const [guestBannerDismissed, setGuestBannerDismissed] = useState<boolean>(false);

  const [coachOpen, setCoachOpen] = useState(false);
  const [coachHint, setCoachHint] = useState<CoachContextHint>({ page: '曲谱库' });
  const [coachPrefill, setCoachPrefill] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);

  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('fretglow_theme', theme);
    } catch {
      /* ignore */
    }
    if (Capacitor.isNativePlatform()) {
      const style = theme === 'dark' ? Style.Dark : Style.Light;
      StatusBar.setStyle({ style }).catch(() => {});
      if (Capacitor.getPlatform() === 'android') {
        StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        StatusBar.setBackgroundColor({ color: theme === 'dark' ? '#000000' : '#F2F2F7' }).catch(() => {});
      }
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('fretglow_lang', lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, stats }));
    } catch {
      /* ignore */
    }
  }, [user, stats]);

  const refreshStoreSettings = useCallback(async () => {
    const live = await fetchStoreSettings();
    if (live) {
      setStoreSettings(live);
      try {
        localStorage.setItem(STORE_CACHE_KEY, JSON.stringify(live));
      } catch {
        /* ignore */
      }
    }
  }, []);

  const refreshHomework = useCallback(async () => {
    const code = user.studentClassCode?.trim().toUpperCase() || 'JIAYIN2026';
    const items = await fetchHomeworkList(code);
    setCloudHomework(items);
  }, [user.studentClassCode]);

  useEffect(() => {
    void refreshStoreSettings();
  }, [refreshStoreSettings]);

  useEffect(() => {
    void refreshHomework();
  }, [refreshHomework]);

  const syncCloudNow = useCallback(async (): Promise<boolean> => {
    const studentId = computeStudentId(user);
    if (!studentId) return false;
    setSyncingCloud(true);
    try {
      const res = await pushStudentCloudSync({
        studentId,
        displayName: user.displayName,
        classCode: user.studentClassCode,
        phone: user.phone,
        stats,
      });
      if (res.ok && res.updatedAt) {
        setLastCloudSyncAt(res.updatedAt);
        return true;
      }
      return false;
    } finally {
      setSyncingCloud(false);
    }
  }, [user, stats]);

  // Debounced auto-push whenever verified logged-in user updates stats or custom songs
  useEffect(() => {
    if (!authInitialized || !user.loggedIn || !user.userId) return;
    const studentId = computeStudentId(user);
    if (!studentId) return;
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void pushStudentCloudSync({
        studentId,
        displayName: user.displayName,
        classCode: user.studentClassCode,
        phone: user.phone,
        stats,
      }).then((r) => {
        if (r.ok && r.updatedAt) setLastCloudSyncAt(r.updatedAt);
      });
    }, 1800);
    return () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    };
  }, [authInitialized, user, stats]);

  const setVoice = useCallback((v: GuitarVoice) => {
    setVoiceState(v);
    guitarSynth.setVoice(v);
  }, []);

  const toggleTheme = useCallback(() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light')), []);
  const toggleLang = useCallback(() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh')), []);
  const t = useCallback((zh: string, en: string) => (lang === 'zh' ? zh : en), [lang]);

  const pullStatsForUser = useCallback((nextUser: UserProfile) => {
    const studentId = computeStudentId(nextUser);
    if (!studentId) return;
    void pullStudentCloudSync(studentId).then((cloud) => {
      if (cloud.found && cloud.stats) {
        setStats((localPrev) => {
          const c = cloud.stats as Partial<PracticeStats>;
          const mergedSongsMap = new Map<string, CustomSong>();
          [...(c.customSongs || []), ...localPrev.customSongs].forEach((s) =>
            mergedSongsMap.set(s.id, s)
          );
          return {
            ...DEFAULT_STATS,
            ...localPrev,
            ...c,
            streakDays: Math.max(localPrev.streakDays, Number(c.streakDays) || 1),
            sessionsThisWeek: Math.max(localPrev.sessionsThisWeek, Number(c.sessionsThisWeek) || 0),
            checkupsPassed: Math.max(localPrev.checkupsPassed, Number(c.checkupsPassed) || 0),
            customSongs: Array.from(mergedSongsMap.values()),
          };
        });
        if (cloud.updatedAt) setLastCloudSyncAt(cloud.updatedAt);
      }
    });
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<PublicUnifiedUser | null> => {
    setAuthLoading(true);
    try {
      const me = await fetchAuthMe();
      if (me.authenticated && me.user) {
        const mapped = mapCloudUserToProfile(me.user);
        setUser(mapped);
        pullStatsForUser(mapped);
        return me.user;
      }
      if (!me.networkError) {
        setStoredAuthToken('');
        setUser(DEFAULT_USER);
      }
      return null;
    } finally {
      setAuthLoading(false);
      setAuthInitialized(true);
    }
  }, [pullStatsForUser]);

  // Auto-consume cross-app ?sso= token / .031988.xyz SSO cookie on mount
  useEffect(() => {
    captureIncomingSsoAndRef();
    void refreshAuthUser();
  }, [refreshAuthUser]);

  const getSourceAppTag = () =>
    Capacitor.isNativePlatform()
      ? Capacitor.getPlatform() === 'ios'
        ? 'fretglow-ios'
        : 'fretglow-android'
      : 'fretglow-web';

  const registerEmailCloud = useCallback(
    async (params: {
      email: string;
      code: string;
      password: string;
      displayName?: string;
      wechatId?: string;
    }): Promise<{ ok: boolean; error?: string; referralApplied?: boolean }> => {
      setAuthLoading(true);
      try {
        const res = await registerByEmail({ ...params, sourceApp: getSourceAppTag() });
        if (res.ok && res.user) {
          const mapped = mapCloudUserToProfile(res.user);
          setUser(mapped);
          pullStatsForUser(mapped);
          return { ok: true, referralApplied: res.referralApplied };
        }
        return { ok: false, error: res.error || '注册失败' };
      } finally {
        setAuthLoading(false);
      }
    },
    [pullStatsForUser]
  );

  const loginEmailCloud = useCallback(
    async (params: {
      email: string;
      password?: string;
      code?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      setAuthLoading(true);
      try {
        const res = await loginByEmail({ ...params, sourceApp: getSourceAppTag() });
        if (res.ok && res.user) {
          const mapped = mapCloudUserToProfile(res.user);
          setUser(mapped);
          pullStatsForUser(mapped);
          return { ok: true };
        }
        return { ok: false, error: res.error || '登录失败' };
      } finally {
        setAuthLoading(false);
      }
    },
    [pullStatsForUser]
  );

  const resetEmailPasswordCloud = useCallback(
    async (params: {
      email: string;
      code: string;
      newPassword: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      setAuthLoading(true);
      try {
        const res = await resetPasswordByEmail({ ...params, sourceApp: getSourceAppTag() });
        if (res.ok && res.user) {
          const mapped = mapCloudUserToProfile(res.user);
          setUser(mapped);
          pullStatsForUser(mapped);
          return { ok: true };
        }
        return { ok: false, error: res.error || '重置密码失败' };
      } finally {
        setAuthLoading(false);
      }
    },
    [pullStatsForUser]
  );

  const bindStudentClass = useCallback(async (classCode: string) => {
    const res = await bindStudentClassCode(classCode);
    if (res.ok && res.user) {
      setUser(mapCloudUserToProfile(res.user));
      return { ok: true };
    }
    return { ok: false, error: res.error || '绑定班级口令失败' };
  }, []);

  const loginCloud = useCallback(
    async (params: {
      mode: 'phone' | 'wechat' | 'student';
      phone?: string;
      wechatId?: string;
      displayName?: string;
      classCode?: string;
    }): Promise<{ ok: boolean; error?: string; referralApplied?: boolean }> => {
      setAuthLoading(true);
      try {
        const sourceApp = Capacitor.isNativePlatform()
          ? Capacitor.getPlatform() === 'ios'
            ? 'fretglow-ios'
            : 'fretglow-android'
          : 'fretglow-web';
        const res = await loginUnified({ ...params, sourceApp });
        if (res.ok && res.user) {
          const mapped = mapCloudUserToProfile(res.user);
          setUser(mapped);
          pullStatsForUser(mapped);
          return { ok: true, referralApplied: res.referralApplied };
        }
        return { ok: false, error: res.error || '登录失败' };
      } finally {
        setAuthLoading(false);
      }
    },
    [pullStatsForUser]
  );

  const verifyFriendCode = useCallback(async (code: string) => {
    const res = await verifyFriendPasscode(code);
    if (res.ok && res.user) {
      setUser(mapCloudUserToProfile(res.user));
      return { ok: true };
    }
    return { ok: false, error: res.error || '口令校验失败' };
  }, []);

  const applyFriendByWechat = useCallback(async (wechatId: string) => {
    const res = await applyFriendVerification(wechatId);
    if (res.ok && res.user) {
      setUser(mapCloudUserToProfile(res.user));
      return { ok: true };
    }
    return { ok: false, error: res.error || '提交申请失败' };
  }, []);

  const openWordPkWithSso = useCallback(() => {
    const url = buildWordPkSsoUrl(user.inviteCode);
    window.open(url, '_blank', 'noopener,noreferrer');
  }, [user.inviteCode]);

  const loginDemo = useCallback(
    (params: {
      displayName: string;
      phone?: string;
      provider: 'phone' | 'wechat' | 'student';
      studentClassCode?: string;
    }) => {
      const nextUser: UserProfile = {
        loggedIn: true,
        displayName: params.displayName,
        phone: params.phone,
        provider: params.provider,
        isPro: params.provider === 'student',
        studentClassCode: params.studentClassCode,
      };
      setUser(nextUser);
      pullStatsForUser(nextUser);
    },
    [pullStatsForUser]
  );

  const logout = useCallback(() => {
    void logoutUnified();
    setUser(DEFAULT_USER);
    setStats(DEFAULT_STATS);
    setLastCloudSyncAt(null);
  }, []);

  const toggleDemoPro = useCallback(() => {
    setUser((prev) => ({ ...prev, isPro: !prev.isPro }));
  }, []);

  const logPractice = useCallback((category: DrillCategory, minutes: number, dailyTaskId?: string) => {
    const today = new Date().getDay();
    setStats((prev) => ({
      ...prev,
      sessionsThisWeek: prev.sessionsThisWeek + 1,
      minutesByCategory: {
        ...prev.minutesByCategory,
        [category]: Math.round((prev.minutesByCategory[category] + minutes) * 10) / 10,
      },
      completedDailyTasks:
        dailyTaskId && !prev.completedDailyTasks.includes(dailyTaskId)
          ? [...prev.completedDailyTasks, dailyTaskId]
          : prev.completedDailyTasks,
      activeDays: prev.activeDays.includes(today) ? prev.activeDays : [...prev.activeDays, today],
    }));
  }, []);

  const toggleLessonMastered = useCallback((lessonId: string) => {
    setStats((prev) => {
      const exists = prev.masteredLessons.includes(lessonId);
      return {
        ...prev,
        masteredLessons: exists
          ? prev.masteredLessons.filter((id) => id !== lessonId)
          : [...prev.masteredLessons, lessonId],
      };
    });
  }, []);

  const recordCheckupPass = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      checkupsPassed: prev.checkupsPassed + 1,
      sessionsThisWeek: prev.sessionsThisWeek + 1,
      minutesByCategory: { ...prev.minutesByCategory, warmup: prev.minutesByCategory.warmup + 1 },
      completedDailyTasks: prev.completedDailyTasks.includes('warmup')
        ? prev.completedDailyTasks
        : [...prev.completedDailyTasks, 'warmup'],
    }));
  }, []);

  const addCustomSong = useCallback((song: Omit<CustomSong, 'id' | 'createdAt'>): CustomSong => {
    const created: CustomSong = {
      ...song,
      id: `custom-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setStats((prev) => ({ ...prev, customSongs: [created, ...prev.customSongs] }));
    return created;
  }, []);

  const deleteCustomSong = useCallback((id: string) => {
    setStats((prev) => ({ ...prev, customSongs: prev.customSongs.filter((s) => s.id !== id) }));
  }, []);

  const saveSongPreset = useCallback((songId: string, preset: Omit<SongPerformancePreset, 'updatedAt'>) => {
    setStats((prev) => ({
      ...prev,
      songPresets: {
        ...(prev.songPresets ?? {}),
        [songId]: { ...preset, updatedAt: new Date().toISOString() },
      },
    }));
  }, []);

  const deleteSongPreset = useCallback((songId: string) => {
    setStats((prev) => {
      const next = { ...(prev.songPresets ?? {}) };
      delete next[songId];
      return { ...prev, songPresets: next };
    });
  }, []);

  const saveSetlist = useCallback(
    (input: { id?: string; name: string; songIds: string[] }): GigSetlist => {
      const entry: GigSetlist = {
        id: input.id || `setlist-${Date.now()}`,
        name: input.name.trim() || '演出歌单',
        songIds: Array.from(new Set(input.songIds)),
        updatedAt: new Date().toISOString(),
      };
      setStats((prev) => {
        const list = prev.setlists ?? [];
        const exists = list.some((s) => s.id === entry.id);
        return {
          ...prev,
          setlists: exists ? list.map((s) => (s.id === entry.id ? entry : s)) : [entry, ...list],
        };
      });
      return entry;
    },
    []
  );

  const deleteSetlist = useCallback((id: string) => {
    setStats((prev) => ({
      ...prev,
      setlists: (prev.setlists ?? []).filter((s) => s.id !== id),
    }));
  }, []);

  const setMeasureNote = useCallback((songId: string, measureIdx: number, note: string) => {
    setStats((prev) => {
      const allNotes = { ...(prev.measureNotes ?? {}) };
      const songNotes = { ...(allNotes[songId] ?? {}) };
      const clean = note.trim();
      if (clean) songNotes[measureIdx] = clean;
      else delete songNotes[measureIdx];
      allNotes[songId] = songNotes;
      return { ...prev, measureNotes: allNotes };
    });
  }, []);

  const setPedalMapping = useCallback((mapping: PedalMapping) => {
    setStats((prev) => ({ ...prev, pedalMapping: { ...mapping } }));
  }, []);

  const dismissOnboarding = useCallback(() => {
    setOnboardingDismissed(true);
    try {
      localStorage.setItem('fretglow_onboard_done', '1');
    } catch {
      /* ignore */
    }
  }, []);

  const dismissGuestBanner = useCallback(() => setGuestBannerDismissed(true), []);

  const openCoach = useCallback((hint?: CoachContextHint, prefillPrompt?: string) => {
    if (hint) setCoachHint(hint);
    if (prefillPrompt) setCoachPrefill(prefillPrompt);
    setCoachOpen(true);
  }, []);

  const closeCoach = useCallback(() => setCoachOpen(false), []);
  const clearCoachPrefill = useCallback(() => setCoachPrefill(null), []);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        lang,
        toggleLang,
        t,
        voice,
        setVoice,
        chartNotationMode,
        setChartNotationMode,
        user,
        authLoading,
        authInitialized,
        loginDemo,
        loginCloud,
        registerEmailCloud,
        loginEmailCloud,
        resetEmailPasswordCloud,
        bindStudentClass,
        refreshAuthUser,
        verifyFriendCode,
        applyFriendByWechat,
        openWordPkWithSso,
        logout,
        toggleDemoPro,
        stats,
        logPractice,
        toggleLessonMastered,
        recordCheckupPass,
        addCustomSong,
        deleteCustomSong,
        saveSongPreset,
        deleteSongPreset,
        saveSetlist,
        deleteSetlist,
        setMeasureNote,
        setPedalMapping,
        onboardingDismissed,
        dismissOnboarding,
        guestBannerDismissed,
        dismissGuestBanner,
        coachOpen,
        openCoach,
        closeCoach,
        coachHint,
        coachPrefill,
        clearCoachPrefill,
        uploadOpen,
        setUploadOpen,
        posterOpen,
        setPosterOpen,
        storeModalOpen,
        setStoreModalOpen,
        storeSettings,
        refreshStoreSettings,
        cloudHomework,
        refreshHomework,
        lastCloudSyncAt,
        syncingCloud,
        syncCloudNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
