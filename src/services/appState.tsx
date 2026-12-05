import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { guitarSynth, type GuitarVoice } from '../audio/guitarSynth';
import type { DrillCategory } from '../data/drills';
import {
  DEFAULT_STORE_SETTINGS,
  fetchHomeworkList,
  fetchStoreSettings,
  pullStudentCloudSync,
  pushStudentCloudSync,
  type CloudHomeworkItem,
  type StoreSettings,
} from './cloudApi';

export type ThemeMode = 'light' | 'dark';
export type LangMode = 'zh' | 'en';

export interface UserProfile {
  loggedIn: boolean;
  displayName: string;
  phone?: string;
  provider?: 'phone' | 'wechat' | 'student';
  isPro: boolean;
  studentClassCode?: string;
}

export interface CustomSong {
  id: string;
  title: string;
  artist: string;
  key: string;
  bpm: number;
  timeSig: '4/4' | '3/4';
  chords: string[];
  createdAt: string;
}

export interface PracticeStats {
  streakDays: number;
  sessionsThisWeek: number;
  minutesByCategory: Record<DrillCategory, number>;
  completedDailyTasks: string[];
  masteredLessons: string[];
  checkupsPassed: number;
  activeDays: number[];
  customSongs: CustomSong[];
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
  user: UserProfile;
  loginDemo: (params: {
    displayName: string;
    phone?: string;
    provider: 'phone' | 'wechat' | 'student';
    studentClassCode?: string;
  }) => void;
  logout: () => void;
  toggleDemoPro: () => void;
  stats: PracticeStats;
  logPractice: (category: DrillCategory, minutes: number, dailyTaskId?: string) => void;
  toggleLessonMastered: (lessonId: string) => void;
  recordCheckupPass: () => void;
  addCustomSong: (song: Omit<CustomSong, 'id' | 'createdAt'>) => CustomSong;
  deleteCustomSong: (id: string) => void;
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
  if (u.phone && u.phone.trim()) return `phone:${u.phone.trim()}`;
  if (u.studentClassCode && u.studentClassCode.trim()) {
    return `stu:${u.studentClassCode.trim().toUpperCase()}:${u.displayName.trim() || 'member'}`;
  }
  return `usr:${u.provider || 'local'}:${u.displayName.trim() || 'guest'}`;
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

  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.user) return parsed.user;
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

  // Debounced auto-push whenever logged-in user updates stats or custom songs
  useEffect(() => {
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
  }, [user, stats]);

  const setVoice = useCallback((v: GuitarVoice) => {
    setVoiceState(v);
    guitarSynth.setVoice(v);
  }, []);

  const toggleTheme = useCallback(() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light')), []);
  const toggleLang = useCallback(() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh')), []);
  const t = useCallback((zh: string, en: string) => (lang === 'zh' ? zh : en), [lang]);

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

      // Pull existing cloud stats from D1 if this student already practiced on another device
      const studentId = computeStudentId(nextUser);
      if (studentId) {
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
      }
    },
    []
  );

  const logout = useCallback(() => {
    setUser(DEFAULT_USER);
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
        user,
        loginDemo,
        logout,
        toggleDemoPro,
        stats,
        logPractice,
        toggleLessonMastered,
        recordCheckupPass,
        addCustomSong,
        deleteCustomSong,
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
