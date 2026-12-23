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
  AudioWaveform,
  ListMusic,
  Plus,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURRICULUM_LESSONS } from '../data/curriculum';
import { CURATED_SONGS, customSongToSongItem, type SongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { guitarSynth } from '../audio/guitarSynth';
import { IosSegmentedControl } from '../components/IosPrimitives';
import {
  buildProgressionSummary,
  chordToArabicDegree,
  getKeySignatureLabel,
} from '../utils/musicDegree';
import { hasRichLyrics } from '../data/songLyrics';

const WEEK_LABELS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const WEEK_LABELS_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const KEY_TILE_GRADIENTS = [
  'linear-gradient(145deg, #FA2D48 0%, #FF6B5B 100%)',
  'linear-gradient(145deg, #007AFF 0%, #5AC8FA 100%)',
  'linear-gradient(145deg, #FF9500 0%, #FFCC00 100%)',
  'linear-gradient(145deg, #AF52DE 0%, #FF2D55 100%)',
  'linear-gradient(145deg, #34C759 0%, #30B0C7 100%)',
  'linear-gradient(145deg, #5856D6 0%, #007AFF 100%)',
];

const FEATURED_SHELF_IDS = [
  {
    id: 'sunny-day-1645',
    tagZh: '黄金 1645',
    tagEn: 'Pop Classic',
    grad: 'linear-gradient(145deg, #0A84FF 0%, #38BDF8 55%, #5E5CE6 100%)',
  },
  {
    id: 'chengdu-folk',
    tagZh: '民谣必弹',
    tagEn: 'Folk Favorite',
    grad: 'linear-gradient(145deg, #FF6B35 0%, #FA2D48 60%, #9D174D 100%)',
  },
  {
    id: 'ordinary-road',
    tagZh: '4 和弦全曲',
    tagEn: '4-Chord Hit',
    grad: 'linear-gradient(145deg, #1E293B 0%, #3B82F6 60%, #06B6D4 100%)',
  },
  {
    id: 'lanlianhua',
    tagZh: '热血扫弦',
    tagEn: 'Rock Strum',
    grad: 'linear-gradient(145deg, #F59E0B 0%, #EA580C 58%, #BE123C 100%)',
  },
  {
    id: 'moon-heart',
    tagZh: '温暖弹唱',
    tagEn: 'Warm Ballad',
    grad: 'linear-gradient(145deg, #7C3AED 0%, #EC4899 65%, #FB7185 100%)',
  },
  {
    id: 'romanza-classical',
    tagZh: '古典指弹',
    tagEn: 'Classical',
    grad: 'linear-gradient(145deg, #059669 0%, #0D9488 58%, #0284C7 100%)',
  },
];

export const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    lang,
    t,
    stats,
    user,
    cloudHomework,
    chartNotationMode,
    setChartNotationMode,
    setUploadOpen,
    setPosterOpen,
    deleteCustomSong,
    saveSetlist,
    deleteSetlist,
  } = useApp();

  const [setlistModalOpen, setSetlistModalOpen] = useState(false);
  const [setlistName, setSetlistName] = useState('');
  const [setlistSelectedIds, setSetlistSelectedIds] = useState<string[]>([]);
  const [setlistSearch, setSetlistSearch] = useState('');
  const savedSetlists = stats.setlists ?? [];
  const allSongsCatalog = useMemo(() => [...stats.customSongs.map(customSongToSongItem), ...CURATED_SONGS], [stats.customSongs]);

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
        const coreMeasures = song.sections[1]?.measures ?? song.sections[0]?.measures ?? [];
        const degCompact = coreMeasures
          .slice(0, 8)
          .map((m) => chordToArabicDegree(m.chord, song.key).rootNum)
          .join('');
        return (
          song.title.toLowerCase().includes(q) ||
          song.artist.toLowerCase().includes(q) ||
          song.genreZh.toLowerCase().includes(q) ||
          song.patternNameZh.toLowerCase().includes(q) ||
          song.key.toLowerCase().includes(q) ||
          degCompact.includes(q.replace(/[^0-7b#]/g, ''))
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
  const masteredCurriculumCount = CURRICULUM_LESSONS.filter((l) =>
    stats.masteredLessons.includes(l.id)
  ).length;
  const curriculumPct = Math.round((masteredCurriculumCount / Math.max(1, CURRICULUM_LESSONS.length)) * 100);

  const featuredShelfSongs = useMemo(() => {
    return FEATURED_SHELF_IDS.map((cfg) => {
      const song = CURATED_SONGS.find((s) => s.id === cfg.id);
      return song ? { ...cfg, song } : null;
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, []);

  return (
    <div className="space-y-5">
      {/* Apple Music Editorial Large Title Header */}
      <div className="flex items-end justify-between gap-2 pt-0.5">
        <div>
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[var(--accent)]">
            {t(`佳茵乐器 · ${CURATED_SONGS.length} 首交互曲谱`, `JIAYIN STUDIO · ${CURATED_SONGS.length} CHARTS`)}
          </div>
          <h1 className="ios-large-title mt-0.5">{t('曲谱库', 'Library')}</h1>
        </div>
        <div className="flex items-center gap-1.5 mb-0.5">
          <Link
            to="/tools/transcribe"
            data-testid="library-transcribe-pill"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-indigo-500/12 text-[12.5px] font-semibold text-indigo-600 dark:text-indigo-400 active:scale-95 transition"
          >
            <AudioWaveform className="w-3.5 h-3.5" />
            <span>{t('智能扒谱', 'Transcribe')}</span>
          </Link>
          <button
            type="button"
            onClick={() => setPosterOpen(true)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[var(--accent-soft)] text-[12.5px] font-semibold text-[var(--accent)] active:scale-95 transition"
          >
            <Award className="w-3.5 h-3.5" />
            <span>{t('打卡战报', 'Card')}</span>
          </button>
        </div>
      </div>

      {/* Elevated Apple Music Pill SearchBar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            `搜索 ${CURATED_SONGS.length} 首曲谱（曲名 / 歌手 / 级数）`,
            `Search ${CURATED_SONGS.length} charts (title / artist / key)...`
          )}
          className="w-full h-11 pl-10 pr-10 rounded-[14px] bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xs text-[13.5px] sm:text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="清除搜索"
            className="w-5 h-5 rounded-full bg-[var(--text-muted)]/30 text-[var(--bg-card)] inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* 1-Tap Glossy Apple iOS Control-Center Quick Dock */}
      {!query.trim() && (
        <div className="grid grid-cols-4 gap-2.5">
          {[
            {
              to: '/tools/tuner',
              icon: Gauge,
              bg: 'linear-gradient(145deg, #0A84FF 0%, #38BDF8 100%)',
              glow: 'rgba(10, 132, 255, 0.34)',
              label: t('调音器', 'Tuner'),
              sub: t('秒调准', 'Tune'),
            },
            {
              to: '/tools/metronome',
              icon: Activity,
              bg: 'linear-gradient(145deg, #FF9500 0%, #FFB800 100%)',
              glow: 'rgba(255, 149, 0, 0.34)',
              label: t('节拍器', 'Beat'),
              sub: t('稳节奏', 'Tempo'),
            },
            {
              to: '/tools/chords',
              icon: BookOpen,
              bg: 'linear-gradient(145deg, #FA2D48 0%, #FF5E7E 100%)',
              glow: 'rgba(250, 45, 72, 0.34)',
              label: t('查和弦', 'Chords'),
              sub: t('看指法', 'Shapes'),
            },
            {
              to: '/studio',
              icon: Clapperboard,
              bg: 'linear-gradient(145deg, #5856D6 0%, #8B5CF6 100%)',
              glow: 'rgba(88, 86, 214, 0.34)',
              label: t('AI 讲题', 'AI Studio'),
              sub: t('拍题讲', 'Tutor'),
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="ios-group am-card-lift py-3 px-1.5 flex flex-col items-center justify-center gap-1.5 active:scale-95"
              >
                <span
                  className="w-11 h-11 rounded-[14px] text-white inline-flex items-center justify-center relative overflow-hidden"
                  style={{
                    background: item.bg,
                    boxShadow: `0 7px 15px -4px ${item.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
                  }}
                >
                  <Icon className="w-[21px] h-[21px] stroke-[2.1]" />
                </span>
                <div className="text-center leading-tight">
                  <div className="text-[12.5px] font-bold text-[var(--text-primary)] truncate">
                    {item.label}
                  </div>
                  <div className="text-[10px] font-medium text-[var(--text-muted)] mt-0.5 truncate">
                    {item.sub}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Apple Music Vinyl Editorial Hero Card (Canon + Live Spinning Record & EQ Bars) */}
      {!query.trim() && (
        <section
          className="rounded-[24px] p-4 sm:p-5 text-white relative overflow-hidden space-y-3.5"
          style={{
            background: 'linear-gradient(135deg, #1E102B 0%, #6D143C 48%, #FA2D48 92%, #FF6B4A 100%)',
            boxShadow: '0 16px 36px -10px rgba(250, 45, 72, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.24)',
          }}
        >
          {/* Ambient radial specular glow */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-8 w-44 h-44 rounded-full bg-white/15 blur-2xl"
          />

          <div className="relative flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-[10.5px] font-bold tracking-wide text-white/95">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FFD60A]" aria-hidden="true" />
                {t('新手第一首 · 跟着红线就能弹', 'START HERE · PLAY ALONG')}
              </div>
              <h2 className="text-[22px] sm:text-[24px] font-extrabold tracking-tight leading-tight text-white truncate">
                {canon.title}
              </h2>
              <p className="text-[12px] text-white/80 font-readout truncate">
                {canon.key} 调 · {canon.bpm} BPM{canon.capo > 0 ? ` · Capo ${canon.capo}` : ''} · 经典分解入门
              </p>
            </div>

            {/* Interactive Spinning Apple Music Vinyl Disc */}
            <button
              type="button"
              onClick={toggleHeroPreview}
              aria-label={previewPlaying ? '暂停黑胶试听' : '点击黑胶试听卡农'}
              className="relative w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] shrink-0 active:scale-95 transition-transform"
            >
              <svg
                viewBox="0 0 88 88"
                className={`w-full h-full drop-shadow-lg ${previewPlaying ? 'am-vinyl-spinning' : ''}`}
              >
                <defs>
                  <radialGradient id="fgVinylGrad" cx="38%" cy="32%" r="70%">
                    <stop offset="0%" stopColor="#3F3F46" />
                    <stop offset="48%" stopColor="#18181B" />
                    <stop offset="100%" stopColor="#09090B" />
                  </radialGradient>
                </defs>
                <circle cx="44" cy="44" r="42" fill="url(#fgVinylGrad)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                <circle cx="44" cy="44" r="34" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="0.7" />
                <circle cx="44" cy="44" r="27" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="0.7" />
                <circle cx="44" cy="44" r="20" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="0.7" />
                {/* Specular light sweep on vinyl */}
                <path d="M 18 24 A 34 34 0 0 1 56 12" fill="none" stroke="rgba(255,255,255,0.26)" strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="44" cy="44" r="15" fill="#FA2D48" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
                <text x="44" y="48.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800">
                  C
                </text>
              </svg>
            </button>
          </div>

          {/* Frosted Glass Acoustic Preview Bar */}
          <div className="relative rounded-[16px] bg-black/25 backdrop-blur-md border border-white/15 p-2.5 flex items-center gap-3">
            <button
              type="button"
              onClick={toggleHeroPreview}
              aria-label={previewPlaying ? '暂停试听' : '试听原声卡农'}
              className="w-9 h-9 rounded-full bg-white text-[#FA2D48] inline-flex items-center justify-center shrink-0 active:scale-95 transition-transform shadow-md"
            >
              {previewPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[12px] font-medium">
                <span className="truncate text-white/95 inline-flex items-center gap-1.5">
                  {previewPlaying && (
                    <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                      <span className="w-[2.5px] h-3 rounded-full bg-white am-eq-bar" />
                      <span className="w-[2.5px] h-2 rounded-full bg-white am-eq-bar" style={{ animationDelay: '0.18s' }} />
                      <span className="w-[2.5px] h-2.5 rounded-full bg-white am-eq-bar" style={{ animationDelay: '0.35s' }} />
                    </span>
                  )}
                  <span className="truncate">
                    {previewPlaying
                      ? `${t('正在示范', 'Playing')} · ${canonMeasures[Math.max(0, previewStep - 1)]?.chord ?? 'C'} 和弦`
                      : t('点一下，先听原声《卡农》', 'Tap to hear Acoustic Canon')}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-white/75 font-readout ml-2 text-[11px]">
                  {previewStep}/{canonMeasures.length}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: `${Math.max(6, (previewStep / canonMeasures.length) * 100)}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="shrink-0 h-8 px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-[11.5px] font-semibold text-white inline-flex items-center gap-1 transition"
            >
              <Upload className="w-3 h-3" />
              <span className="hidden sm:inline">{t('拍谱导入', 'Import')}</span>
            </button>
          </div>

          <div className="relative grid grid-cols-2 gap-2.5">
            <Link
              to="/practice/canon-c"
              className="h-10 rounded-[13px] bg-white text-[#FA2D48] text-[14px] font-bold inline-flex items-center justify-center gap-1.5 shadow-md active:scale-[0.98] transition"
            >
              <Play className="w-4 h-4 fill-current" />
              {t('直接跟弹', 'Play Along')}
            </Link>
            <Link
              to="/score/canon-c/live"
              className="h-10 rounded-[13px] bg-white/18 backdrop-blur-md border border-white/20 hover:bg-white/25 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            >
              <Compass className="w-4 h-4" />
              {t('1 分钟看懂谱', 'Quick Guide')}
            </Link>
          </div>
        </section>
      )}

      {/* Apple Music Editorial Album Shelf (精选热门唱片墙) */}
      {!query.trim() && featuredShelfSongs.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">
              {t('精选热门 · 点封面直接弹', 'Top Picks for Guitarists')}
            </h2>
            <span className="text-[12px] font-medium text-[var(--text-muted)]">
              {t('左右滑看更多', 'Swipe')}
            </span>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-1 px-1">
            {featuredShelfSongs.map(({ song, tagZh, tagEn, grad }) => {
              const shortTitle = song.title.split('（')[0].trim();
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
                  className="w-[144px] sm:w-[156px] shrink-0 snap-start cursor-pointer group space-y-2"
                >
                  {/* Square Apple Music Album Artwork */}
                  <div
                    className="aspect-square rounded-[20px] p-3 text-white relative overflow-hidden flex flex-col justify-between am-card-lift"
                    style={{
                      background: grad,
                      boxShadow: '0 10px 24px -8px rgba(15, 23, 42, 0.28), inset 0 1px 0 rgba(255,255,255,0.32)',
                    }}
                  >
                    {/* Subtle SVG fretboard & vinyl geometry overlay */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 140 140"
                      className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
                    >
                      <circle cx="118" cy="118" r="56" fill="none" stroke="white" strokeWidth="1.2" />
                      <circle cx="118" cy="118" r="38" fill="none" stroke="white" strokeWidth="0.9" />
                      <line x1="0" y1="34" x2="140" y2="34" stroke="white" strokeWidth="0.6" />
                      <line x1="0" y1="54" x2="140" y2="54" stroke="white" strokeWidth="0.6" />
                      <line x1="0" y1="74" x2="140" y2="74" stroke="white" strokeWidth="0.6" />
                    </svg>

                    <div className="relative flex items-center justify-between gap-1">
                      <span className="px-2 py-0.5 rounded-full bg-black/22 backdrop-blur-md text-[10px] font-bold">
                        {lang === 'zh' ? tagZh : tagEn}
                      </span>
                      <span className="text-[10.5px] font-bold font-readout text-white/85">
                        {song.bpm} BPM
                      </span>
                    </div>

                    <div className="relative flex items-end justify-between gap-1">
                      <div className="leading-none">
                        <div className="text-[28px] font-black tracking-tight font-readout drop-shadow-xs">
                          {song.key}
                        </div>
                        <div className="text-[10px] font-semibold text-white/80 mt-0.5">
                          {song.timeSig} · {song.capo > 0 ? `Capo ${song.capo}` : t('原调', 'Open')}
                        </div>
                      </div>
                      <Link
                        to={`/practice/${song.id}`}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={t(`直接跟弹 ${shortTitle}`, `Play ${shortTitle}`)}
                        className="w-9 h-9 rounded-full bg-white/92 text-[#FA2D48] inline-flex items-center justify-center shadow-md group-hover:scale-105 active:scale-95 transition-transform"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="px-0.5 min-w-0">
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">
                      {shortTitle}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                      {song.artist} · {'★'.repeat(song.difficulty)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Collapsible Daily Plan */}
      {!query.trim() && (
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
      )}

      {/* Zero-Basis Guided Curriculum Station Banner (Apple Music Course Card) */}
      {!query.trim() && (
        <Link
          to="/training"
          className="ios-group am-card-lift p-4 flex items-center gap-3.5 relative overflow-hidden active:scale-[0.99]"
          style={{
            backgroundImage: 'linear-gradient(120deg, rgba(250,45,72,0.06) 0%, rgba(255,149,0,0.05) 55%, transparent 100%)',
          }}
        >
          <span
            className="w-12 h-12 rounded-[15px] text-white inline-flex items-center justify-center shrink-0"
            style={{
              background: 'linear-gradient(145deg, #FA2D48 0%, #FF9500 100%)',
              boxShadow: '0 8px 18px -5px rgba(250, 45, 72, 0.42), inset 0 1px 0 rgba(255,255,255,0.4)',
            }}
          >
            <GraduationCap className="w-6 h-6" />
          </span>
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                {t('零基础从头学 · 42 关系统教程', 'Zero-to-Fluent · 42 Guided Lessons')}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-bold shrink-0">
                {t('民谣+电吉', '2 Tracks')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-soft)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(4, curriculumPct)}%`,
                    background: 'linear-gradient(90deg, #FA2D48 0%, #FF9500 100%)',
                  }}
                />
              </div>
              <span className="text-[11px] font-semibold font-readout text-[var(--text-muted)] shrink-0">
                {masteredCurriculumCount}/{CURRICULUM_LESSONS.length} {t('关', 'done')}
              </span>
            </div>
          </div>
          <span className="shrink-0 h-8 px-3 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold inline-flex items-center gap-0.5 shadow-xs">
            <span>{masteredCurriculumCount > 0 ? t('继续', 'Resume') : t('开练', 'Start')}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      )}

      {/* Curated Song Library (Apple Music Inset Grouped Track List) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)]">
            {chartNotationMode === 'degree'
              ? t('级数曲谱库', 'Degree Charts Library')
              : chartNotationMode === 'chord'
                ? t('和弦歌词曲谱库', 'Chord & Lyrics Library')
                : t('级数 + 和弦双显曲库', 'Dual Chart Library')}
          </h2>
          <span className="text-[13px] font-medium text-[var(--text-muted)] tabular-nums shrink-0">
            {displayedSongs.length} / {CURATED_SONGS.length + customSongItems.length} {t('首', 'songs')}
          </span>
        </div>

        {/* Bandeng-Style Gig Setlists Shelf (Create / Launch Multi-Song Rehearsal & Live Gig Lists) */}
        {!query.trim() && (
          <div data-testid="library-setlists-section" className="ios-group p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--text-primary)]">
                <ListMusic className="w-4 h-4 text-[var(--accent)]" />
                <span>{t('演出歌单 · 排练连播', 'Gig Setlists')}</span>
                <span className="text-[11px] font-readout text-[var(--text-muted)]">
                  ({savedSetlists.length})
                </span>
              </div>
              <button
                type="button"
                data-testid="create-setlist-btn"
                onClick={() => {
                  setSetlistName(t('周末弹唱歌单', 'Weekend Gig'));
                  setSetlistSelectedIds(['canon-c', 'sunny-day-1645', 'chengdu-folk']);
                  setSetlistSearch('');
                  setSetlistModalOpen(true);
                }}
                className="h-7 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('新建歌单', 'New Setlist')}</span>
              </button>
            </div>
            {savedSetlists.length === 0 ? (
              <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                {t(
                  '把常练或演出曲目排成歌单，进入练琴页自动带出每首歌保存的「专属调性/Capo/调音台方案」，支持一键或踏板连切下一首。',
                  'Group songs into gig setlists. Each song loads its saved key, capo & 6-track mixer preset automatically.'
                )}
              </p>
            ) : (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {savedSetlists.map((sl) => {
                  const firstId = sl.songIds[0] || 'canon-c';
                  return (
                    <div
                      key={sl.id}
                      data-testid={`setlist-card-${sl.id}`}
                      className="shrink-0 w-[196px] rounded-[12px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                          {sl.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteSetlist(sl.id)}
                          aria-label={t('删除歌单', 'Delete setlist')}
                          className="text-[var(--text-muted)] hover:text-rose-500 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-readout">
                        {t(`共 ${sl.songIds.length} 首曲目`, `${sl.songIds.length} songs`)}
                      </div>
                      <button
                        type="button"
                        data-testid={`launch-setlist-${sl.id}`}
                        onClick={() =>
                          navigate(`/practice/${encodeURIComponent(firstId)}?setlist=${encodeURIComponent(sl.id)}`)
                        }
                        className="w-full h-7 rounded-[8px] bg-[var(--accent)] text-white text-[11.5px] font-bold inline-flex items-center justify-center gap-1 active:opacity-80"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{t('歌单连播开演', 'Start Setlist')}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Global Chart Notation Switcher: 级数谱 ↔ 和弦歌词谱 ↔ 双显 */}
        <div className="ios-group p-2.5 flex items-center justify-between gap-2.5">
          <span className="text-[12px] font-bold text-[var(--text-secondary)] pl-1 shrink-0">
            {t('谱面模式', 'Notation')}
          </span>
          <div className="flex-1 max-w-[280px]">
            <IosSegmentedControl
              size="sm"
              value={chartNotationMode}
              onChange={setChartNotationMode}
              options={[
                { value: 'degree', label: t('级数谱', 'Degrees') },
                { value: 'chord', label: t('和弦歌词', 'Chords') },
                { value: 'dual', label: t('双显', 'Dual') },
              ]}
            />
          </div>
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
            <div className="ios-group overflow-hidden">
              {visibleSongs.map((song, idx) => {
                const isCustom = song.id.startsWith('custom-');
                const barCount = song.sections.reduce((acc, s) => acc + s.measures.length, 0);
                const isElec = song.genreZh.includes('电吉他');
                const tileGrad = KEY_TILE_GRADIENTS[idx % KEY_TILE_GRADIENTS.length];
                const sampleSection =
                  song.sections.find((s) => s.id === 'verse1' || s.id === 'verse' || s.id === 'p1') ??
                  song.sections[0];
                const sampleChords = (sampleSection?.measures ?? []).slice(0, 6).map((m) => m.chord);
                const progressionLine =
                  chartNotationMode === 'dual'
                    ? sampleChords
                        .slice(0, 4)
                        .map((c) => `${chordToArabicDegree(c, song.key).degree}(${c})`)
                        .join(' · ')
                    : buildProgressionSummary(
                        sampleChords,
                        song.key,
                        chartNotationMode === 'chord' ? 'chord' : 'degree',
                        6
                      );
                const songHasLyrics =
                  hasRichLyrics(song.id) ||
                  song.sections.some((s) => s.measures.some((m) => Boolean(m.lyric)));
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
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-soft)]/50 active:bg-[var(--ios-fill)] transition-colors cursor-pointer relative"
                  >
                    {/* Vibrant Apple Music Artwork Key Tile with Subtle Vinyl Ring Sheen */}
                    <div
                      className="w-12 h-12 rounded-[13px] shrink-0 flex flex-col items-center justify-center text-white relative overflow-hidden font-readout"
                      style={{
                        background: tileGrad,
                        boxShadow: '0 6px 14px -5px rgba(15, 23, 42, 0.25), inset 0 1px 0 rgba(255,255,255,0.35)',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-3 -right-3 w-9 h-9 rounded-full border border-white/25"
                      />
                      <span className="relative text-[15.5px] font-extrabold leading-none">{song.key}</span>
                      <span className="relative text-[9px] font-semibold opacity-90 mt-0.5">{song.timeSig}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                          {song.title}
                        </h3>
                        {stats.songPresets?.[song.id] && (
                          <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            {t('方案', 'Preset')}
                          </span>
                        )}
                        {songHasLyrics && (
                          <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] bg-[#34C759]/14 text-[#15803D] dark:text-[#4ADE80]">
                            {t('歌词', 'Lyrics')}
                          </span>
                        )}
                        <span
                          className={`shrink-0 text-[10px] font-semibold font-readout px-1.5 py-0.5 rounded-[5px] ${
                            isElec
                              ? 'bg-[#007AFF]/12 text-[#007AFF]'
                              : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          }`}
                        >
                          {isElec ? t('电吉全曲', 'Electric') : t(`${barCount}小节`, `${barCount} bars`)}
                        </span>
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5 font-readout">
                        {song.artist} · {getKeySignatureLabel(song.key)} · {song.bpm} BPM
                        {song.capo > 0 ? ` · Capo ${song.capo}` : ''}
                      </div>
                      {progressionLine && (
                        <div className="mt-1 flex items-center gap-1.5 min-w-0">
                          <span className="shrink-0 text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-soft)] text-[var(--text-secondary)]">
                            {chartNotationMode === 'degree'
                              ? t('级数', 'Deg')
                              : chartNotationMode === 'chord'
                                ? t('和弦', 'Chd')
                                : t('双显', 'Dual')}
                          </span>
                          <span className="text-[11.5px] font-bold font-readout text-[var(--accent)] truncate">
                            {progressionLine}
                          </span>
                        </div>
                      )}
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
                      <span className="ios-hairline-bottom" style={{ left: '72px' }} />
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

      {/* Gig Setlist Creator Modal */}
      {setlistModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setSetlistModalOpen(false)}
        >
          <div
            data-testid="setlist-creator-modal"
            className="w-full max-w-md rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-2xl max-h-[82vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <ListMusic className="w-4 h-4 text-[var(--accent)]" />
                <span>{t('创建演出 / 排练歌单', 'Create Gig Setlist')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setSetlistModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={setlistName}
              onChange={(e) => setSetlistName(e.target.value)}
              data-testid="setlist-name-input"
              placeholder={t('歌单名称（如：周末路演 / 乐队排练）', 'Setlist name')}
              className="w-full h-10 px-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[13.5px] font-semibold text-[var(--text-primary)]"
            />
            <input
              value={setlistSearch}
              onChange={(e) => setSetlistSearch(e.target.value)}
              placeholder={t('筛选曲目添加到歌单…', 'Filter songs to add…')}
              className="w-full h-9 px-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)]"
            />
            <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 min-h-[180px] max-h-[300px]">
              {allSongsCatalog
                .filter((s) =>
                  !setlistSearch.trim()
                    ? true
                    : `${s.title} ${s.artist}`.toLowerCase().includes(setlistSearch.trim().toLowerCase())
                )
                .slice(0, 45)
                .map((s) => {
                  const checked = setlistSelectedIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setSetlistSelectedIds((prev) =>
                          prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                        )
                      }
                      className={`w-full px-3 py-2 rounded-[10px] flex items-center justify-between gap-2 text-left transition ${
                        checked
                          ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/40'
                          : 'bg-[var(--bg-soft)] border border-transparent'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                          {s.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {s.artist} · {s.key}调 · {s.bpm} BPM
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          checked ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
                        }`}
                      >
                        {checked ? setlistSelectedIds.indexOf(s.id) + 1 : '+'}
                      </span>
                    </button>
                  );
                })}
            </div>
            <button
              type="button"
              data-testid="setlist-confirm-save-btn"
              disabled={setlistSelectedIds.length === 0}
              onClick={() => {
                saveSetlist({ name: setlistName, songIds: setlistSelectedIds });
                setSetlistModalOpen(false);
              }}
              className="w-full h-10 rounded-[11px] bg-[var(--accent)] disabled:opacity-40 text-white text-[13.5px] font-bold"
            >
              {t(`保存歌单（已选 ${setlistSelectedIds.length} 首）`, `Save Setlist (${setlistSelectedIds.length})`)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
