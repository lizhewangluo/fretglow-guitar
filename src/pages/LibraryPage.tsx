import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Play,
  Pause,
  Compass,
  Upload,
  CheckCircle2,
  Circle,
  Search,
  ChevronRight,
  ChevronDown,
  Award,
  Trash2,
  X,
  Gauge,
  Activity,
  BookOpen,
  Clapperboard,
  GraduationCap,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURRICULUM_LESSONS } from '../data/curriculum';
import { CURATED_SONGS, customSongToSongItem, type SongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { guitarSynth } from '../audio/guitarSynth';
import { IosSegmentedControl } from '../components/IosPrimitives';

const WEEK_LABELS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const WEEK_LABELS_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    lang,
    t,
    stats,
    user,
    cloudHomework,
    setUploadOpen,
    setPosterOpen,
    deleteCustomSong,
  } = useApp();

  const [tab, setTab] = useState<'all' | 'mine' | 'homework'>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');
  const [keyFilter, setKeyFilter] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState<number>(30);
  const [planOpen, setPlanOpen] = useState<boolean>(false);
  const [query, setQuery] = useState('');
  const [liveOnly, setLiveOnly] = useState(false);

  useEffect(() => {
    setVisibleCount(30);
  }, [tab, genreFilter, keyFilter, query, liveOnly]);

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
        if (genreFilter === '电吉他') {
          if (!g.includes('电吉他') && !g.includes('摇滚') && !g.includes('rock') && !g.includes('electric')) {
            return false;
          }
        } else if (!g.includes(genreFilter)) {
          return false;
        }
      }
      if (keyFilter !== 'all' && song.key !== keyFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          song.title.toLowerCase().includes(q) ||
          song.artist.toLowerCase().includes(q) ||
          song.genreZh.toLowerCase().includes(q) ||
          song.patternNameZh.toLowerCase().includes(q) ||
          song.key.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tab, customSongItems, liveOnly, genreFilter, keyFilter, query]);

  const visibleSongs = displayedSongs.slice(0, visibleCount);

  const genrePills = [
    { id: 'all', zh: '全部', en: 'All' },
    { id: '流行', zh: '华语流行', en: 'Mandopop' },
    { id: '民谣', zh: '民谣弹唱', en: 'Folk' },
    { id: '电吉他', zh: '电吉他/摇滚', en: 'Electric/Rock' },
    { id: '少儿', zh: '少儿启蒙', en: 'Kids' },
    { id: '古典', zh: '古典吉他', en: 'Classical' },
    { id: '欧美', zh: '欧美金曲', en: 'Western' },
    { id: '爵士', zh: '爵士蓝调', en: 'Jazz' },
  ];

  const keyPills = ['all', 'C', 'G', 'Am', 'Em', 'D', 'A', 'E', 'F'];

  const dailyTasks = [
    {
      id: 'warmup',
      title: t('10 秒吉他声音体检', '10s Guitar Sound Checkup'),
      sub: t('查查有没有打品或哑音', 'Check for buzz & muted strings'),
      mins: '2 分钟',
      to: '/tools/checkup',
    },
    {
      id: 'switch',
      title: t('新手换和弦热身', 'Beginner Chord Switches'),
      sub: 'C → G → Am → Fmaj7',
      mins: '5 分钟',
      to: '/training?drill=open-chords-loop',
    },
    {
      id: 'song',
      title: t('慢速跟弹《卡农》', 'Play Along · Canon in C'),
      sub: t('看着亮灯指法跟着弹', 'Follow glowing finger guide'),
      mins: '6 分钟',
      to: '/practice/canon-c',
    },
  ];

  const completedCount = dailyTasks.filter((d) => stats.completedDailyTasks.includes(d.id)).length;

  return (
    <div className="space-y-5">
      {/* Native iOS Large Title Header */}
      <div className="flex items-end justify-between gap-2 pt-0.5">
        <h1 className="ios-large-title">{t('曲谱库', 'Library')}</h1>
        <button
          type="button"
          onClick={() => setPosterOpen(true)}
          className="inline-flex items-center gap-1 text-[14px] font-medium text-[var(--accent)] pb-1 active:opacity-50"
        >
          <Award className="w-4 h-4" />
          <span>{t('打卡战报', 'Card')}</span>
        </button>
      </div>

      {/* Native iOS UISearchBar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            `搜索 ${CURATED_SONGS.length} 首完整曲谱（曲名、歌手、和弦或调性）`,
            `Search ${CURATED_SONGS.length} full interactive charts...`
          )}
          className="w-full h-10 pl-9 pr-9 ios-search-field text-[15px] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="清除搜索"
            className="w-5 h-5 rounded-full bg-[var(--text-muted)]/30 text-[var(--bg-card)] inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* 1-Tap Essential Quick Dock (Cohesive Restrained Studio Surface) */}
      {!query.trim() && (
        <div className="grid grid-cols-4 gap-2">
          {[
            { to: '/tools/tuner', icon: Gauge, accent: true, label: t('调音器', 'Tuner') },
            { to: '/tools/metronome', icon: Activity, accent: false, label: t('节拍器', 'Beat') },
            { to: '/tools/chords', icon: BookOpen, accent: false, label: t('查和弦', 'Chords') },
            { to: '/studio', icon: Clapperboard, accent: false, label: t('AI 讲题', 'AI Studio') },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="ios-group py-3 px-1.5 flex flex-col items-center justify-center gap-1.5 hover:border-[var(--accent)]/40 active:scale-95 transition"
              >
                <span
                  className={`w-10 h-10 rounded-[11px] inline-flex items-center justify-center ${
                    item.accent
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                </span>
                <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Studio Featured Card + Daily Plan & Curriculum (Side-by-side Bento on Tablet/Desktop) */}
      {!query.trim() && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <section
            className="lg:col-span-7 rounded-[20px] p-4 sm:p-5 text-white relative overflow-hidden flex flex-col justify-between gap-3.5 border border-white/10"
            style={{
              background: 'linear-gradient(145deg, #151518 0%, #1F1F24 100%)',
            }}
          >
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-[2px] bg-[var(--accent)]"
            />
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  {t('新手第一首 · 跟着红线就能弹', 'START HERE · PLAY ALONG')}
                </div>
                <h2 className="text-[20px] sm:text-[22px] font-bold tracking-tight mt-0.5 leading-tight text-white">
                  {canon.title}
                </h2>
                <p className="text-[12px] text-zinc-400 font-readout mt-0.5 truncate">
                  {canon.key} 调 · {canon.bpm} BPM{canon.capo > 0 ? ` · Capo ${canon.capo}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="shrink-0 h-8 px-3 rounded-full bg-white/10 hover:bg-white/15 text-[12px] font-semibold text-white inline-flex items-center gap-1 transition"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t('拍谱导入', 'Import')}</span>
              </button>
            </div>

            <div className="rounded-[13px] bg-white/[0.06] border border-white/10 p-2.5 flex items-center gap-3">
              <button
                type="button"
                onClick={toggleHeroPreview}
                aria-label={previewPlaying ? '暂停试听' : '试听原声卡农'}
                className="w-9 h-9 rounded-full bg-[var(--accent)] text-white inline-flex items-center justify-center shrink-0 active:scale-95 transition"
              >
                {previewPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[12px] font-medium">
                  <span className="truncate text-zinc-100">
                    {previewPlaying
                      ? `${t('正在示范', 'Playing')} · ${canonMeasures[Math.max(0, previewStep - 1)]?.chord ?? 'C'} 和弦`
                      : t('点一下，先听原声《卡农》', 'Tap to hear Acoustic Canon')}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-zinc-400 font-readout ml-2 text-[11px]">
                    {previewStep}/{canonMeasures.length}
                  </span>
                </div>
                <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${(previewStep / canonMeasures.length) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/practice/canon-c"
                className="h-10 rounded-[11px] bg-[var(--accent)] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-85 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                {t('直接跟弹', 'Play Along')}
              </Link>
              <Link
                to="/score/canon-c/live"
                className="h-10 rounded-[11px] bg-white/10 hover:bg-white/15 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition"
              >
                <Compass className="w-4 h-4" />
                {t('1 分钟看懂谱', 'Quick Guide')}
              </Link>
            </div>
          </section>

          <div className="lg:col-span-5 flex flex-col gap-3 justify-between">
            {/* Compact Collapsible Daily Plan */}
            <section className="ios-group overflow-hidden">
              <button
                type="button"
                onClick={() => setPlanOpen((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left active:bg-[var(--ios-fill)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[14px] font-bold text-[var(--text-primary)] truncate">
                    {t(`今日练琴清单（已完成 ${completedCount}/3）`, `Daily Plan (${completedCount}/3)`)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold shrink-0">
                    {t(`连续 ${stats.streakDays} 天`, `${stats.streakDays}d`)}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform ${planOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {planOpen && (
                <div className="border-t border-[var(--ios-separator)]">
                  <div className="px-4 py-2.5 flex items-center justify-between border-b border-[var(--ios-separator)]">
                    {(lang === 'zh' ? WEEK_LABELS_ZH : WEEK_LABELS_EN).map((lbl, dIdx) => {
                      const isToday = new Date().getDay() === dIdx;
                      const active = stats.activeDays.includes(dIdx);
                      return (
                        <div key={dIdx} className="flex flex-col items-center gap-1">
                          <span className="text-[10px] font-medium text-[var(--text-muted)]">{lbl}</span>
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold border-2 ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                : isToday
                                  ? 'border-[var(--text-muted)] text-[var(--text-primary)]'
                                  : 'border-[var(--ios-fill)] text-transparent'
                            }`}
                          >
                            {active ? '✓' : '·'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {dailyTasks.map((task, idx) => {
                    const done = stats.completedDailyTasks.includes(task.id);
                    return (
                      <Link
                        key={task.id}
                        to={task.to}
                        className="flex items-center gap-3 px-4 py-3 active:bg-[var(--ios-fill)] transition-colors relative"
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-[#34C759] shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-[var(--ios-chevron)] shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-[14.5px] font-medium truncate ${
                              done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="text-[12px] text-[var(--text-muted)] truncate">{task.sub}</div>
                        </div>
                        <span className="text-[12px] text-[var(--text-muted)] shrink-0">{task.mins}</span>
                        <ChevronRight className="w-4 h-4 text-[var(--ios-chevron)] shrink-0 -mr-1" />
                        {idx < dailyTasks.length - 1 && (
                          <span className="ios-hairline-bottom" style={{ left: '48px' }} />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Zero-Basis Guided Curriculum Entry Banner */}
            <Link
              to="/training"
              className="ios-group px-4 py-3.5 flex-1 flex items-center gap-3 active:bg-[var(--ios-fill)] transition-colors"
            >
              <span className="w-10 h-10 rounded-[11px] bg-[var(--accent)] text-white inline-flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14.5px] font-bold text-[var(--text-primary)] truncate">
                    {t('零基础从头学 · 42 关系统教程', 'Zero-to-Fluent · 42 Guided Lessons')}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-bold shrink-0">
                    {t('民谣+电吉', '2 Tracks')}
                  </span>
                </div>
                <div className="text-[12px] text-[var(--text-muted)] truncate mt-0.5">
                  {t(
                    `手把手一关一关学，带真琴节拍跟练（已通关 ${CURRICULUM_LESSONS.filter((l) => stats.masteredLessons.includes(l.id)).length}/${CURRICULUM_LESSONS.length}）`,
                    `Step-by-step interactive lessons (${CURRICULUM_LESSONS.filter((l) => stats.masteredLessons.includes(l.id)).length}/${CURRICULUM_LESSONS.length} done)`
                  )}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--ios-chevron)] shrink-0" />
            </Link>
          </div>
        </div>
      )}

      {/* Curated Song Library (Apple Music Inset Grouped Track List) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)]">
            {t('完整交互曲谱库', 'Full Interactive Charts')}
          </h2>
          <span className="text-[13px] font-medium text-[var(--text-muted)] tabular-nums">
            {displayedSongs.length} / {CURATED_SONGS.length + customSongItems.length} {t('首', 'songs')}
          </span>
        </div>

        {/* Native iOS Segmented Control */}
        <IosSegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: t('全部曲库', 'All') },
            { value: 'mine', label: `${t('我的自建', 'Mine')} (${customSongItems.length})` },
            { value: 'homework', label: t('启蒙作业', 'Homework') },
          ]}
        />

        {/* Horizontal Apple Music Genre Pills + Live Toggle */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            type="button"
            onClick={() => setLiveOnly((v) => !v)}
            className={`shrink-0 h-8 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1 transition-colors ${
              liveOnly
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Compass className="w-3 h-3" />
            {t('深度解析', 'Live')}
          </button>
          {genrePills.map((gp) => (
            <button
              key={gp.id}
              type="button"
              onClick={() => setGenreFilter(gp.id)}
              className={`shrink-0 h-8 px-3 rounded-full text-[12px] font-semibold transition-colors ${
                genreFilter === gp.id
                  ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                  : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'zh' ? gp.zh : gp.en}
            </button>
          ))}
        </div>

        {/* Compact Key Filter Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {keyPills.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKeyFilter(k)}
              className={`shrink-0 h-7 px-2.5 rounded-lg text-[11.5px] font-semibold transition-colors ${
                keyFilter === k
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
              }`}
            >
              {k === 'all' ? t('全部调性', 'All Keys') : `${k} 调`}
            </button>
          ))}
        </div>

        {tab === 'homework' && (
          <div className="space-y-3">
            {!user.studentClassCode && (
              <div className="ios-group px-4 py-3 flex items-center justify-between gap-3 text-[13px]">
                <span className="text-[var(--text-secondary)]">
                  {t('当前展示公开班 JIAYIN2026 作业；佳茵学员可在「我的」绑定班级口令同步专属作业。', 'Showing JIAYIN2026 class homework. Bind your class code in Account.')}
                </span>
                <Link to="/auth" className="shrink-0 font-semibold text-[var(--accent)]">
                  {t('去绑定', 'Bind')}
                </Link>
              </div>
            )}

            {cloudHomework.length > 0 && (
              <div>
                <div className="ios-section-header flex items-center justify-between">
                  <span>{t(`老师本周下发作业 · ${user.studentClassCode || 'JIAYIN2026'}`, `TEACHER ASSIGNMENTS · ${user.studentClassCode || 'JIAYIN2026'}`)}</span>
                  <span className="text-[var(--accent)]">{cloudHomework.length} 项</span>
                </div>
                <div className="ios-group overflow-hidden">
                  {cloudHomework.map((hw, idx) => (
                    <div
                      key={hw.id}
                      onClick={() => navigate(`/practice/${hw.songId || 'canon-c'}?bpm=${hw.targetBpm || 76}`)}
                      className="px-4 py-3 flex items-start justify-between gap-3 active:bg-[var(--ios-fill)] cursor-pointer relative"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                          <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                            {hw.dueDate}
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {hw.songKey} 调 · 目标 {hw.targetBpm} BPM
                          </span>
                        </div>
                        <div className="text-[15px] font-semibold text-[var(--text-primary)] mt-1">
                          {hw.title}
                        </div>
                        {hw.noteZh && (
                          <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                            {hw.noteZh}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 self-center px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold">
                        {t('去练', 'Go')}
                      </span>
                      {idx < cloudHomework.length - 1 && (
                        <span className="ios-hairline-bottom" style={{ left: '16px' }} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Inset Grouped Song Rows */}
        {displayedSongs.length === 0 ? (
          <div className="ios-group p-8 text-center space-y-3">
            <p className="text-[14px] text-[var(--text-secondary)]">
              {tab === 'mine'
                ? t('还没有自定义曲谱，点右上角「+」拍谱或导入 MIDI 即可开始跟弹。', 'No custom charts yet — tap + to scan or import MIDI.')
                : t('没有找到匹配的曲目，换个关键词试试。', 'No matching songs found.')}
            </p>
            {tab === 'mine' && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="h-10 px-5 rounded-[11px] bg-[var(--accent)] text-white text-[14px] font-semibold"
              >
                {t('立即导入曲谱', 'Import Chart')}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="ios-group overflow-hidden grid grid-cols-1 lg:grid-cols-2">
              {visibleSongs.map((song, idx) => {
                const isCustom = song.id.startsWith('custom-');
                const barCount = song.sections.reduce((acc, s) => acc + s.measures.length, 0);
                const isElec = song.genreZh.includes('电吉他');
                return (
                  <div
                    key={song.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/score/${song.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/score/${song.id}`);
                      }
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-soft)]/50 active:bg-[var(--ios-fill)] transition-colors cursor-pointer relative lg:border-b lg:odd:border-r border-[var(--ios-separator)]"
                  >
                    {/* Restrained Tactile Studio Key Badge (Zero Rainbow Gradients) */}
                    <div
                      className={`w-11 h-11 rounded-[10px] shrink-0 flex flex-col items-center justify-center border font-readout ${
                        isElec
                          ? 'bg-[var(--text-primary)] text-[var(--bg-page)] border-transparent'
                          : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <span className="text-[14.5px] font-bold leading-none">{song.key}</span>
                      <span className="text-[9px] font-medium opacity-70 mt-0.5">{song.timeSig}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                          {song.title}
                        </h3>
                        <span
                          className={`shrink-0 text-[10px] font-semibold font-readout px-1.5 py-0.5 rounded-[5px] ${
                            isElec
                              ? 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                              : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          }`}
                        >
                          {isElec ? t('电吉全曲', 'Electric') : t(`${barCount}小节`, `${barCount} bars`)}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] truncate mt-0.5 font-readout">
                        {song.artist} · {song.sections.length}段 · {song.bpm} BPM
                        {song.capo > 0 ? ` · Capo ${song.capo}` : ''} · {'★'.repeat(song.difficulty)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`确定删除自定义曲谱《${song.title}》吗？`)) {
                              deleteCustomSong(song.id);
                            }
                          }}
                          aria-label={t('删除曲谱', 'Delete')}
                          className="w-8 h-8 rounded-full text-[var(--text-muted)] hover:text-[#FF3B30] inline-flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <Link
                        to={`/practice/${song.id}`}
                        aria-label={t('开始跟弹', 'Play along')}
                        className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center active:opacity-60"
                      >
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </Link>
                      <ChevronRight className="w-4 h-4 text-[var(--ios-chevron)] -mr-1" />
                    </div>

                    {idx < visibleSongs.length - 1 && (
                      <span className="ios-hairline-bottom lg:hidden" style={{ left: '72px' }} />
                    )}
                  </div>
                );
              })}
            </div>

            {displayedSongs.length > visibleSongs.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 40)}
                className="w-full ios-group py-3 text-center text-[15px] font-medium text-[var(--accent)] active:bg-[var(--ios-fill)]"
              >
                {t(
                  `加载更多（已显示 ${visibleSongs.length} / ${displayedSongs.length} 首）`,
                  `Load More (${visibleSongs.length} / ${displayedSongs.length})`
                )}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
