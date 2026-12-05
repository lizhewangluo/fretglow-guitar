import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Play,
  Pause,
  Sparkles,
  Upload,
  Gauge,
  Activity,
  BookOpen,
  CheckCircle2,
  Search,
  ChevronRight,
  Flame,
  ShieldCheck,
  Award,
  Trash2,
  GraduationCap,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS, customSongToSongItem, type SongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { guitarSynth } from '../audio/guitarSynth';

const WEEK_LABELS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const WEEK_LABELS_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    lang,
    t,
    stats,
    user,
    onboardingDismissed,
    dismissOnboarding,
    setUploadOpen,
    setPosterOpen,
    deleteCustomSong,
  } = useApp();

  const [tab, setTab] = useState<'all' | 'mine' | 'homework'>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');
  const [showAllSongs, setShowAllSongs] = useState<boolean>(false);
  const [query, setQuery] = useState('');
  const [liveOnly, setLiveOnly] = useState(false);

  // Built-in 16s Karplus-Strong Hero Canon Audio Preview Player
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewStep, setPreviewStep] = useState(0);
  const previewTimerRef = useRef<number | null>(null);

  const canon = CURATED_SONGS[0];
  const canonMeasures = canon.sections[0].measures;

  const stopPreview = () => {
    if (previewTimerRef.current !== null) {
      window.clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewPlaying(false);
  };

  useEffect(() => () => stopPreview(), []);

  const toggleHeroPreview = () => {
    if (previewPlaying) {
      stopPreview();
      return;
    }
    guitarSynth.unlock();
    setPreviewPlaying(true);
    let idx = previewStep % canonMeasures.length;
    const playStep = (i: number) => {
      const m = canonMeasures[i];
      const ch = findChordByName(m.chord);
      guitarSynth.arpeggioChord(ch.frets, { stepSec: 0.16, capo: 2, volume: 0.56 });
      setPreviewStep(i + 1);
    };
    playStep(idx);
    previewTimerRef.current = window.setInterval(() => {
      idx = (idx + 1) % canonMeasures.length;
      playStep(idx);
      if (idx === canonMeasures.length - 1) {
        window.setTimeout(() => stopPreview(), 1700);
      }
    }, 1850);
  };

  const customSongItems = useMemo(
    () => stats.customSongs.map(customSongToSongItem),
    [stats.customSongs]
  );

  const displayedSongs: SongItem[] = useMemo(() => {
    const base =
      tab === 'mine'
        ? customSongItems
        : tab === 'homework'
          ? CURATED_SONGS.filter((s) => s.isHomework)
          : [...customSongItems, ...CURATED_SONGS];

    return base.filter((song) => {
      if (liveOnly && !song.hasLive) return false;
      if (genreFilter !== 'all') {
        const g = `${song.genreZh} ${song.genreEn}`.toLowerCase();
        if (!g.includes(genreFilter)) return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          song.title.toLowerCase().includes(q) ||
          song.artist.toLowerCase().includes(q) ||
          song.genreZh.toLowerCase().includes(q) ||
          song.key.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tab, customSongItems, liveOnly, genreFilter, query]);

  const visibleSongs = showAllSongs || query.trim() || genreFilter !== 'all' ? displayedSongs : displayedSongs.slice(0, 24);

  const genrePills = [
    { id: 'all', zh: '全部风格', en: 'All' },
    { id: '少儿', zh: '少儿启蒙', en: 'Kids' },
    { id: '民谣', zh: '民谣弹唱', en: 'Folk' },
    { id: '流行', zh: '华语流行', en: 'Mandopop' },
    { id: '古典', zh: '古典吉他', en: 'Classical' },
    { id: '摇滚', zh: '电吉/摇滚', en: 'Rock' },
    { id: '欧美', zh: '欧美金曲', en: 'Western' },
    { id: '爵士', zh: '爵士蓝调', en: 'Jazz/Blues' },
  ];

  const dailyTasks = [
    {
      id: 'warmup',
      title: t('10 秒逐弦绿色体检 · 根治打品哑音', '10s Green String Checkup · Zero Buzz'),
      mins: '2m',
      to: '/tools/checkup',
    },
    {
      id: 'switch',
      title: t('锚点换和弦 · C → G → Am → Fmaj7', 'Anchor Switches · C → G → Am → Fmaj7'),
      mins: '6m',
      to: '/training?drill=open-chords-loop',
    },
    {
      id: 'song',
      title: t('完整弹一遍 · 卡农 Canon in C', 'Play Full Run · Canon in C'),
      mins: '6m',
      to: '/practice/canon-c',
    },
  ];

  const completedCount = dailyTasks.filter((d) => stats.completedDailyTasks.includes(d.id)).length;

  return (
    <div className="space-y-5">
      {/* 1. First-Visit 3-Minute Canon Onboarding Funnel */}
      {!onboardingDismissed && (
        <section className="relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-amber-50 via-rose-50 to-white dark:from-slate-900 dark:via-[#171226] dark:to-slate-900 border border-rose-200/70 dark:border-rose-500/25 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Sparkles className="w-3 h-3" />
                {t('第一次来？NEW HERE?', 'NEW HERE?')}
              </span>
              <h1 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                {t('先用 3 分钟，弹响《卡农》', 'Play "Canon" in 3 Minutes')}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
                {t(
                  '不用死背复杂五线谱，跟着发光四指色码 + 真实钢弦原声，3 步弹响人生第一首神曲：',
                  'No dry sight-reading needed — follow V4.5 glowing finger colors & real acoustic audio:'
                )}
              </p>
            </div>
            <button
              onClick={dismissOnboarding}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
            >
              {t('跳过引导', 'Skip')}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-2xl bg-white/80 dark:bg-white/5 p-2.5 border border-black/5 dark:border-white/10">
              <div className="font-extrabold text-[var(--accent)]">1 · {t('看懂它', 'See It')}</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {t('1 分钟动态解析', '1-min Live guide')}
              </div>
            </div>
            <div className="rounded-2xl bg-white/80 dark:bg-white/5 p-2.5 border border-black/5 dark:border-white/10">
              <div className="font-extrabold text-cyan-600 dark:text-cyan-400">2 · {t('弹响它', 'Play It')}</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {t('自适应流速跟弹', 'Adaptive tempo')}
              </div>
            </div>
            <div className="rounded-2xl bg-white/80 dark:bg-white/5 p-2.5 border border-black/5 dark:border-white/10">
              <div className="font-extrabold text-violet-600 dark:text-violet-400">3 · {t('弹你的歌', 'Your Song')}</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {t('拍谱/粘贴秒拆', 'Upload & split')}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Link
              to="/score/canon-c/live"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--accent)] text-white text-xs sm:text-sm font-bold shadow-sm hover:opacity-95"
            >
              <Sparkles className="w-4 h-4" />
              {t('开始：看深度解析', 'Start: Live Breakdown')}
            </Link>
            <Link
              to="/practice/canon-c"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-card)] text-xs sm:text-sm font-bold hover:opacity-90"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {t('直接跟弹', 'Play Along')}
            </Link>
            <Link
              to="/score/chengdu-folk"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white/80 dark:bg-white/10 text-xs font-semibold text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)]"
            >
              {t('《成都》赵雷 · 进阶', '"Chengdu" · Intermediate')}
            </Link>
          </div>
        </section>
      )}

      {/* 2. Featured Hero + Today's Focus Plan (2-Column Responsive Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Hero Card: Start Here Canon-C + Real Web Audio Scrubber */}
        <section className="lg:col-span-7 surface-card rounded-3xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                {t('新手第一首 · START HERE', 'START HERE · FEATURED')}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t('已人工校准', 'Verified')}
              </span>
            </div>

            <div className="mt-2 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[var(--text-primary)]">{canon.title}</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {canon.artist} · Key {canon.key} · {canon.bpm} BPM · Capo {canon.capo}
                </p>
              </div>
              <Link
                to="/practice/canon-c"
                className="shrink-0 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-bold shadow-sm hover:opacity-95"
              >
                {t('开始练琴', 'Practice')}
              </Link>
            </div>

            <p className="mt-3 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {lang === 'zh' ? canon.hookZh : canon.hookEn}
            </p>
          </div>

          {/* Inline Interactive Karplus-Strong Audio Preview Player */}
          <div className="mt-4 p-3 rounded-2xl bg-[var(--bg-soft)] flex items-center gap-3">
            <button
              onClick={toggleHeroPreview}
              className="w-10 h-10 rounded-full bg-[var(--text-primary)] text-[var(--bg-card)] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
              aria-label={previewPlaying ? '暂停试听' : '试听原声卡农'}
            >
              {previewPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-[var(--text-primary)] truncate">
                  {previewPlaying
                    ? `${t('正在原声演奏', 'Playing')}: ${canonMeasures[Math.max(0, previewStep - 1)]?.chord ?? 'C'}`
                    : t('点击试听物理建模原声《卡农》8 小节', 'Preview Karplus-Strong Acoustic Canon')}
                </span>
                <span className="shrink-0 whitespace-nowrap text-[var(--text-muted)] tabular-nums ml-2">
                  {previewStep}/{canonMeasures.length} {t('小节', 'bars')}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#FF2D55] to-amber-400 transition-all duration-300"
                  style={{ width: `${(previewStep / canonMeasures.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Daily Focus Plan (14 min) + Sun-Sat Rings + Parent Honor Poster */}
        <section className="lg:col-span-5 surface-card rounded-3xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                  {t('今日计划', 'Focus Plan')}
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]">
                  14 min
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-amber-500">
                <Flame className="w-4 h-4 fill-amber-500" />
                <span>{stats.streakDays} {t('天连胜', 'd')}</span>
              </div>
            </div>

            {/* Sun-Sat Weekly Ring Strip */}
            <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
              {(lang === 'zh' ? WEEK_LABELS_ZH : WEEK_LABELS_EN).map((lbl, dIdx) => {
                const isToday = new Date().getDay() === dIdx;
                const active = stats.activeDays.includes(dIdx);
                return (
                  <div key={dIdx} className="flex flex-col items-center gap-1">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : isToday
                            ? 'border-slate-400 text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {lbl}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 3 Structured Daily Tasks */}
            <div className="mt-3.5 space-y-2">
              {dailyTasks.map((task) => {
                const done = stats.completedDailyTasks.includes(task.id);
                return (
                  <Link
                    key={task.id}
                    to={task.to}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[var(--bg-soft)] hover:ring-1 hover:ring-[var(--accent)]/40 transition-all"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          done ? 'text-emerald-500 fill-emerald-500/20' : 'text-[var(--text-muted)]'
                        }`}
                      />
                      <span className={`text-xs font-semibold truncate ${done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                        {task.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">{task.mins}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => setPosterOpen(true)}
            className="mt-3.5 w-full py-2 px-3 rounded-2xl bg-gradient-to-r from-amber-500/15 to-rose-500/15 border border-amber-500/25 text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-1.5 hover:opacity-90"
          >
            <Award className="w-4 h-4" />
            {t(
              `生成今日练琴打卡战报（已完成 ${completedCount}/3）`,
              `Share Daily Practice Card (${completedCount}/3)`
            )}
          </button>
        </section>
      </div>

      {/* 3. Quick Action Row (5 High-Frequency Pills) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        <button
          onClick={() => setUploadOpen(true)}
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          <Upload className="w-3.5 h-3.5 text-[var(--accent)]" />
          {t('上传 / 拍谱', 'Upload Score')}
        </button>
        <Link
          to="/tools/checkup"
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-bold text-emerald-700 dark:text-emerald-300"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {t('10 秒逐弦体检', '10s Checkup')}
        </Link>
        <Link
          to="/tools/tuner"
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          <Gauge className="w-3.5 h-3.5 text-cyan-500" />
          {t('调音器', 'Tuner')}
        </Link>
        <Link
          to="/tools/metronome"
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          <Activity className="w-3.5 h-3.5 text-amber-500" />
          {t('节拍齿轮', 'Metronome')}
        </Link>
        <Link
          to="/tools/chords"
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          <BookOpen className="w-3.5 h-3.5 text-violet-500" />
          {t('110+ 和弦字典', 'Chords')}
        </Link>
      </div>

      {/* 4. Song Library List */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
              {t('曲谱库', 'Library')}
            </h2>
            <span className="text-xs font-bold text-[var(--text-muted)]">
              {CURATED_SONGS.length + customSongItems.length} {t('首', 'songs')}
            </span>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs">
            <button
              onClick={() => setTab('all')}
              className={`px-3 py-1 rounded-full font-bold ${tab === 'all' ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              {t('全部', 'All')}
            </button>
            <button
              onClick={() => setTab('mine')}
              className={`px-3 py-1 rounded-full font-bold ${tab === 'mine' ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              {t('我的', 'Mine')} ({customSongItems.length})
            </button>
            <button
              onClick={() => setTab('homework')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold ${tab === 'homework' ? 'bg-[var(--bg-card)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              {t('启蒙作业', 'Homework')}
            </button>
          </div>
        </div>

        {/* Search & Live Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('搜索曲名、艺人、风格或调性（如 卡农 / G / 少儿）…', 'Search songs, artists, key...')}
              className="w-full pl-9 pr-4 py-2.5 rounded-2xl surface-card text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
            />
          </div>
          <button
            onClick={() => setLiveOnly((v) => !v)}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold border transition-colors ${
              liveOnly
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                : 'surface-card text-[var(--text-secondary)]'
            }`}
          >
            ✨ {t('仅看深度解析 Live', 'Live Breakdown Only')}
          </button>
        </div>

        {/* Genre Filter Strip (106 Curated Songs across 7 Genres) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {genrePills.map((gp) => (
            <button
              key={gp.id}
              onClick={() => setGenreFilter(gp.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                genreFilter === gp.id
                  ? 'bg-[var(--text-primary)] text-[var(--bg-card)] border-transparent'
                  : 'surface-card text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'zh' ? gp.zh : gp.en}
            </button>
          ))}
        </div>

        {tab === 'homework' && !user.studentClassCode && (
          <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-800 dark:text-cyan-200 flex items-center justify-between gap-2">
            <span>
              {t(
                '当前展示公开少儿/入门必练作业谱；佳茵乐器在读学员可在登录页输入班级口令（如 JIAYIN2026）同步每周定制曲目。',
                'Showing public beginner curriculum charts. Enter your student class code in Login to sync class assignments.'
              )}
            </span>
            <Link to="/auth" className="shrink-0 font-bold underline">
              {t('填口令', 'Code')}
            </Link>
          </div>
        )}

        {/* Song Cards Grid */}
        {displayedSongs.length === 0 ? (
          <div className="surface-card rounded-3xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[var(--text-secondary)]">
              {tab === 'mine'
                ? t('还没有上传自定义曲谱，点击下方粘贴和弦或拍谱即刻生成可跟弹曲谱！', 'No uploaded songs yet — upload or paste a chord chart to play along!')
                : t('没有找到匹配的曲目，换个关键词试试', 'No matching songs found.')}
            </p>
            {tab === 'mine' && (
              <button
                onClick={() => setUploadOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5" />
                {t('立即上传 / 粘贴和弦谱', 'Upload Chord Sheet')}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleSongs.map((song) => {
              const isCustom = song.id.startsWith('custom-');
              return (
                <div
                  key={song.id}
                  onClick={() => navigate(`/score/${song.id}`)}
                  className="surface-card rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[var(--accent)]/50 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Key Badge */}
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500/12 to-amber-500/15 dark:from-cyan-500/20 dark:to-violet-500/20 flex flex-col items-center justify-center shrink-0 border border-[var(--border-subtle)]">
                      <span className="text-sm font-extrabold text-[var(--accent)] dark:text-cyan-300 leading-none">
                        {song.key}
                      </span>
                      <span className="text-[9px] font-bold text-[var(--text-muted)] mt-0.5">{song.timeSig}</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-bold text-sm text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                          {song.title}
                        </h3>
                        {song.hasLive && (
                          <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            {t('深度解析', 'Live')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                        {song.artist} · {song.bpm} BPM
                        {song.capo > 0 ? ` · Capo ${song.capo}` : ''} · {'★'.repeat(song.difficulty)}
                        {'☆'.repeat(3 - song.difficulty)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {isCustom && (
                      <button
                        onClick={() => deleteCustomSong(song.id)}
                        className="p-2 rounded-full text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
                        title={t('删除曲谱', 'Delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <Link
                      to={`/practice/${song.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold hover:bg-[var(--accent)] hover:text-white transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {t('练琴', 'Play')}
                    </Link>
                    <ChevronRight className="w-4 h-4 text-[var(--text-muted)] hidden sm:block" />
                  </div>
                </div>
              );
            })}
          </div>
          {displayedSongs.length > visibleSongs.length && (
            <div className="text-center pt-1">
              <button
                onClick={() => setShowAllSongs(true)}
                className="px-6 py-2.5 rounded-full surface-card text-xs font-extrabold text-[var(--accent)] hover:border-[var(--accent)]"
              >
                {t(`展开全部 ${displayedSongs.length} 首精校曲谱 ↓`, `Show all ${displayedSongs.length} songs ↓`)}
              </button>
            </div>
          )}
          </div>
        )}
      </section>
    </div>
  );
};
