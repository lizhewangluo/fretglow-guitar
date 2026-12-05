import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Repeat,
  Minus,
  Plus,
  Flame,
  Gauge,
  Sparkles,
  Award,
  Activity,
  Maximize2,
  Minimize2,
  TrendingUp,
  Sun,
  FileImage,
  Footprints,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS, customSongToSongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { getCapoRecommendation, nameToPc, transposeChordName } from '../data/musicTheory';
import { guitarSynth } from '../audio/guitarSynth';
import { MicPitchListener, type PitchReading } from '../audio/pitchDetector';
import { ChordDiagram } from '../components/ChordDiagram';
import { TabMeasureView } from '../components/TabMeasureView';
import { ScoreExportModal } from '../components/ScoreExportModal';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export const PracticePlayerPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { lang, t, stats, logPractice, setPosterOpen } = useApp();

  const song = useMemo(() => {
    const found = CURATED_SONGS.find((s) => s.id === id);
    if (found) return found;
    const custom = stats.customSongs.find((c) => c.id === id);
    if (custom) return customSongToSongItem(custom);
    return CURATED_SONGS[0];
  }, [id, stats.customSongs]);

  const flatMeasures = useMemo(
    () =>
      song.sections.flatMap((sec, sIdx) =>
        sec.measures.map((m) => ({ ...m, sectionIdx: sIdx, sectionId: sec.id }))
      ),
    [song]
  );

  // v1.1: 3-way view mode (Classic | V4.5 Fretboard | 6-String TAB)
  const [viewMode, setViewMode] = useState<'classic' | 'fretboard' | 'tab'>('fretboard');
  const [bpm, setBpm] = useState(song.bpm);
  const [capo, setCapo] = useState(song.capo);
  const [playing, setPlaying] = useState(false);

  // v1.1 Luopu-inspired pro practice upgrades
  const [performanceMode, setPerformanceMode] = useState(searchParams.get('mode') === 'stage');
  const [countInEnabled, setCountInEnabled] = useState(true);
  const [countInLeft, setCountInLeft] = useState(0); // >0 while counting in 1..4
  const [progressiveOn, setProgressiveOn] = useState(false); // 越练越快 70% -> 80% -> 90% -> 100%
  const [progPct, setProgPct] = useState(70);
  const [progLoopsDone, setProgLoopsDone] = useState(0);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [pedalToast, setPedalToast] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const [adaptive, setAdaptive] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(true);
  const [guideAudioOn, setGuideAudioOn] = useState(true);
  const [loopSectionIdx, setLoopSectionIdx] = useState<number | null>(null);
  const [tipIdx, setTipIdx] = useState(0);

  const [curIdx, setCurIdx] = useState(0);
  const [beat, setBeat] = useState(0);
  const [streak, setStreak] = useState(0);
  const [micOn, setMicOn] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [lastPitch, setLastPitch] = useState<PitchReading | null>(null);
  const [barMatched, setBarMatched] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const micRef = useRef<MicPitchListener | null>(null);
  const timerRef = useRef<number | null>(null);
  const countInTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const barMatchedRef = useRef(false);
  const sessionLoggedRef = useRef(false);
  const progLoopsRef = useRef(0);
  const progPctRef = useRef(70);

  const cur = flatMeasures[curIdx] ?? flatMeasures[0];
  const next = flatMeasures[(curIdx + 1) % flatMeasures.length];
  const curChordObj = findChordByName(cur.chord);
  const nextChordObj = findChordByName(next.chord);

  const tips = lang === 'zh' ? song.aiTipsZh : song.aiTipsEn;
  const capoHint = getCapoRecommendation(transposeChordName(song.key, capo));

  const targetPcs = useMemo(() => {
    const pcs = new Set<number>();
    curChordObj.frets.forEach((f, sIdx) => {
      if (f >= 0) {
        const midi = [40, 45, 50, 55, 59, 64][sIdx] + f + capo;
        pcs.add(((midi % 12) + 12) % 12);
      }
    });
    pcs.add((nameToPc(curChordObj.root) + capo) % 12);
    return pcs;
  }, [curChordObj, capo]);

  const stopTimers = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (countInTimerRef.current !== null) {
      window.clearInterval(countInTimerRef.current);
      countInTimerRef.current = null;
    }
    setCountInLeft(0);
  };

  // Screen WakeLock management (keeps phone screen awake on music stand!)
  useEffect(() => {
    const shouldLock = playing || performanceMode;
    const navAny = navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } };
    if (shouldLock && navAny.wakeLock) {
      navAny.wakeLock
        .request('screen')
        .then((sentinel) => {
          wakeLockRef.current = sentinel;
          setWakeLockActive(true);
        })
        .catch(() => setWakeLockActive(false));
    } else if (!shouldLock && wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
    }
    return () => {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [playing, performanceMode]);

  const flashPedalToast = (msg: string) => {
    setPedalToast(msg);
    window.setTimeout(() => setPedalToast(null), 1600);
  };

  // Start / Pause with optional 1-bar Count-In (预备拍)
  const toggleStartStop = () => {
    if (playing || countInLeft > 0) {
      stopTimers();
      setPlaying(false);
      return;
    }
    guitarSynth.unlock();
    if (!countInEnabled) {
      setPlaying(true);
      return;
    }
    const totalCount = cur.beats || 4;
    const beatMs = Math.round((60 / Math.max(40, bpm)) * 1000);
    let left = totalCount;
    setCountInLeft(left);
    guitarSynth.playMetronomeClick('strong', 'rim', 0.8);
    countInTimerRef.current = window.setInterval(() => {
      left--;
      if (left <= 0) {
        if (countInTimerRef.current !== null) {
          window.clearInterval(countInTimerRef.current);
          countInTimerRef.current = null;
        }
        setCountInLeft(0);
        setPlaying(true);
      } else {
        setCountInLeft(left);
        guitarSynth.playMetronomeClick('normal', 'rim', 0.65);
      }
    }, beatMs);
  };

  // Bluetooth Foot-Pedal & Keyboard Shortcuts (PageDown / PageUp / Arrows / Space / Shift+Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (e.shiftKey) {
          // Luopu-style Shift+Space: freeze right on the current bar for instant audit
          stopTimers();
          setPlaying(false);
          flashPedalToast(t(`已定格在第 ${cur.bar} 小节 (${cur.chord})`, `Frozen on m.${cur.bar} (${cur.chord})`));
        } else {
          toggleStartStop();
        }
      } else if (e.key === 'PageDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        setCurIdx((prev) => {
          const n = (prev + 1) % flatMeasures.length;
          const m = flatMeasures[n];
          if (m) guitarSynth.strumChord(findChordByName(m.chord).frets, { capo, volume: 0.45 });
          flashPedalToast(`🦶 → m.${m?.bar} ${m?.chord}`);
          return n;
        });
        setBeat(0);
      } else if (e.key === 'PageUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurIdx((prev) => {
          const n = (prev - 1 + flatMeasures.length) % flatMeasures.length;
          const m = flatMeasures[n];
          if (m) guitarSynth.strumChord(findChordByName(m.chord).frets, { capo, volume: 0.45 });
          flashPedalToast(`🦶 ← m.${m?.bar} ${m?.chord}`);
          return n;
        });
        setBeat(0);
      } else if (e.key === 'Escape' && performanceMode) {
        setPerformanceMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cur, flatMeasures, capo, playing, countInLeft, performanceMode, countInEnabled, bpm]);

  const toggleProgressive = () => {
    const nextVal = !progressiveOn;
    setProgressiveOn(nextVal);
    if (nextVal) {
      progPctRef.current = 70;
      progLoopsRef.current = 0;
      setProgPct(70);
      setProgLoopsDone(0);
      const startBpm = Math.max(44, Math.round(song.bpm * 0.7));
      setBpm(startBpm);
      setStatusNotice(t(`🔥 已开启「越练越快」：从 70% (${startBpm} BPM) 起步，每 2 遍自动 +10%！`, `🔥 Progressive Mode: starting at 70% (${startBpm} BPM), +10% every 2 loops!`));
    } else {
      setBpm(song.bpm);
      setStatusNotice(null);
    }
  };

  const toggleMic = async () => {
    if (micOn) {
      micRef.current?.stop();
      setMicOn(false);
      setLastPitch(null);
      return;
    }
    try {
      setMicError(null);
      if (!micRef.current) micRef.current = new MicPitchListener();
      await micRef.current.start((reading) => {
        if (!reading || reading.clarity < 0.6) return;
        setLastPitch(reading);
        const pc = ((reading.midi % 12) + 12) % 12;
        if (targetPcs.has(pc)) {
          barMatchedRef.current = true;
          setBarMatched(true);
        }
      });
      setMicOn(true);
    } catch {
      setMicError(t('无法打开麦克风，请在手机/浏览器权限中允许录音', 'Microphone permission denied'));
    }
  };

  useEffect(() => {
    return () => {
      stopTimers();
      micRef.current?.stop();
    };
  }, []);

  // Main deterministic practice engine
  useEffect(() => {
    if (!playing) {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    guitarSynth.unlock();
    const beatMs = Math.round((60 / Math.max(40, bpm)) * 1000);
    let localIdx = curIdx;
    let localBeat = beat;

    const fireBeat = (mIndex: number, bIndex: number) => {
      const m = flatMeasures[mIndex];
      if (!m) return;
      if (metronomeOn) {
        guitarSynth.playMetronomeClick(bIndex === 0 ? 'strong' : 'normal', 'wood', 0.65);
      }
      if (guideAudioOn && bIndex === 0) {
        const ch = findChordByName(m.chord);
        guitarSynth.strumChord(ch.frets, { capo, volume: 0.48 });
      }
    };

    fireBeat(localIdx, localBeat);

    timerRef.current = window.setInterval(() => {
      const currentMeasure = flatMeasures[localIdx];
      const barBeats = currentMeasure?.beats ?? 4;
      localBeat++;

      if (localBeat >= barBeats) {
        const matched = !micOn || barMatchedRef.current;
        if (matched) {
          setStreak((s) => s + 1);
          if (adaptive && micOn && !progressiveOn) {
            setBpm((prev) => {
              const nextBpm = Math.min(song.bpm + 16, prev + 2);
              if (nextBpm !== prev) setStatusNotice(t('稳住了！自适应 +2 BPM', 'Locked in! +2 BPM'));
              return nextBpm;
            });
          }
        } else {
          setStreak(0);
          if (adaptive && micOn && !progressiveOn) {
            setBpm((prev) => {
              const nextBpm = Math.max(48, prev - 4);
              setStatusNotice(t('检测到卡顿，自动降速 -4 BPM', 'Easing -4 BPM'));
              return nextBpm;
            });
          }
        }
        barMatchedRef.current = false;
        setBarMatched(false);

        localBeat = 0;
        let nextIdx = localIdx + 1;
        let wrappedLoop = false;

        if (loopSectionIdx !== null) {
          const secIndices = flatMeasures
            .map((m, i) => (m.sectionIdx === loopSectionIdx ? i : -1))
            .filter((i) => i >= 0);
          if (secIndices.length > 0 && (nextIdx > secIndices[secIndices.length - 1] || nextIdx < secIndices[0])) {
            nextIdx = secIndices[0];
            wrappedLoop = true;
          }
        } else if (nextIdx >= flatMeasures.length) {
          nextIdx = 0;
          wrappedLoop = true;
          if (!sessionLoggedRef.current) {
            sessionLoggedRef.current = true;
            logPractice('warmup', 5, song.id === 'canon-c' ? 'song' : undefined);
          }
        }

        // Progressive Speed-Up ("越练越快": every 2 loops +10% up to 100%)
        if (wrappedLoop && progressiveOn) {
          progLoopsRef.current += 1;
          setProgLoopsDone(progLoopsRef.current);
          if (progLoopsRef.current % 2 === 0 && progPctRef.current < 100) {
            const newPct = Math.min(100, progPctRef.current + 10);
            progPctRef.current = newPct;
            setProgPct(newPct);
            const newBpm = Math.round((song.bpm * newPct) / 100);
            setBpm(newBpm);
            setStatusNotice(
              newPct >= 100
                ? t(`🎉 恭喜冲上 100% 原速 (${newBpm} BPM)！`, `🎉 Reached 100% full speed (${newBpm} BPM)!`)
                : t(`🚀 越练越快！提速至 ${newPct}% (${newBpm} BPM)`, `🚀 Level up! ${newPct}% (${newBpm} BPM)`)
            );
          }
        }

        localIdx = nextIdx;
        setCurIdx(localIdx);
      }

      setBeat(localBeat);
      fireBeat(localIdx, localBeat);
    }, beatMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, bpm, metronomeOn, guideAudioOn, capo, loopSectionIdx, adaptive, micOn, progressiveOn]);

  // Upcoming 4-bar preview strip for Performance Mode
  const upcomingBars = useMemo(() => {
    return [0, 1, 2, 3].map((offset) => flatMeasures[(curIdx + offset) % flatMeasures.length]);
  }, [flatMeasures, curIdx]);

  const wrapperCls = performanceMode
    ? 'fixed inset-0 z-50 bg-[var(--bg-page)] overflow-y-auto safe-stage flex flex-col justify-between gap-4'
    : 'space-y-4';

  return (
    <div className={wrapperCls}>
      {/* Top Bar: Back + Beat Pulse + Performance Mode & Streak */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        {performanceMode ? (
          <button
            onClick={() => setPerformanceMode(false)}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full surface-card text-xs font-extrabold text-[var(--text-primary)]"
          >
            <Minimize2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            {t('退出演奏', 'Exit')}
          </button>
        ) : (
          <button
            onClick={() => {
              stopTimers();
              setPlaying(false);
              navigate(`/score/${song.id}`);
            }}
            className="min-w-0 inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[var(--text-secondary)]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-[82px] sm:max-w-[200px]">{song.title}</span>
          </button>
        )}

        {/* 4-Beat Pulse Indicator */}
        <div className="shrink-0 flex items-center gap-1 sm:gap-1.5 px-2 py-1 rounded-full surface-card">
          {Array.from({ length: cur.beats }).map((_, b) => (
            <div
              key={b}
              className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-extrabold transition-all ${
                countInLeft > 0
                  ? 'bg-amber-500 text-white animate-pulse'
                  : playing && beat === b
                    ? b === 0
                      ? 'bg-[var(--accent)] text-white scale-110 shadow-sm'
                      : 'bg-cyan-500 text-white scale-105'
                    : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              {countInLeft > 0 ? countInLeft : b + 1}
            </div>
          ))}
        </div>

        {/* Right Quick Controls */}
        <div className="shrink-0 flex items-center gap-1 sm:gap-1.5">
          {!performanceMode && (
            <>
              <button
                onClick={() => setExportOpen(true)}
                className="p-1.5 sm:p-2 rounded-full surface-card text-[var(--text-secondary)] hover:text-[var(--accent)]"
                title={t('导出高清乐谱 / A4 打印', 'Export Sheet / A4')}
              >
                <FileImage className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <button
                onClick={() => setPerformanceMode(true)}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold"
                title={t('纯净演奏模式（屏幕常亮 + 蓝牙踏板）', 'Stage Performance Mode')}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('演奏模式', 'Stage')}</span>
              </button>
            </>
          )}
          <div className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-extrabold">
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span className="tabular-nums">{streak}</span>
          </div>
          {!performanceMode && (
            <button
              onClick={() => setPosterOpen(true)}
              className="hidden sm:inline-flex p-1.5 rounded-full surface-card text-amber-500"
              title={t('生成打卡战报', 'Practice Poster')}
            >
              <Award className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Count-In Banner or Pedal/Progressive Toast */}
      {(countInLeft > 0 || pedalToast || statusNotice) && (
        <div className="text-center">
          {countInLeft > 0 ? (
            <span className="inline-block px-4 py-1.5 rounded-full bg-amber-500 text-white text-xs sm:text-sm font-black shadow-md">
              🥁 {t(`预备拍准备：${countInLeft}…`, `Count-in: ${countInLeft}...`)}
            </span>
          ) : pedalToast ? (
            <span className="inline-block px-3.5 py-1 rounded-full bg-slate-900 text-white text-xs font-bold">
              {pedalToast}
            </span>
          ) : (
            <span className="inline-block px-3.5 py-1 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-extrabold">
              {statusNotice}
            </span>
          )}
        </div>
      )}

      {/* Central Stage: 3 Views (Classic | V4.5 Fretboard | 6-String TAB) + NEXT */}
      <section className={`surface-card rounded-3xl p-4 sm:p-6 space-y-4 ${performanceMode ? 'flex-1 flex flex-col justify-center' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 3-View Mode Switcher */}
          <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs">
            <button
              onClick={() => setViewMode('classic')}
              className={`px-3 py-1 rounded-full font-bold ${
                viewMode === 'classic' ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t('经典', 'Classic')}
            </button>
            <button
              onClick={() => setViewMode('fretboard')}
              className={`px-3 py-1 rounded-full font-bold ${
                viewMode === 'fretboard' ? 'bg-[var(--bg-card)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t('V4.5 指板', 'Fretboard')}
            </button>
            <button
              onClick={() => setViewMode('tab')}
              className={`px-3 py-1 rounded-full font-bold ${
                viewMode === 'tab' ? 'bg-[var(--bg-card)] text-cyan-600 dark:text-cyan-400 shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t('六线谱 TAB', 'TAB')}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            {wakeLockActive && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px]">
                <Sun className="w-3 h-3" />
                {t('常亮', 'Awake')}
              </span>
            )}
            {micOn && (
              <span
                className={`px-2.5 py-1 rounded-full ${
                  barMatched
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                }`}
              >
                🎤 {lastPitch ? `${lastPitch.noteName}${lastPitch.octave}` : t('监听中…', 'Listening')}
                {barMatched ? ' ✓' : ''}
              </span>
            )}
            <span className="text-[var(--text-muted)]">
              m.{cur.bar}/{flatMeasures.length}
            </span>
          </div>
        </div>

        {/* Main Chord Stage + NEXT Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-8 flex flex-col items-center justify-center py-2">
            {viewMode === 'classic' ? (
              <div className="text-center space-y-2 py-4">
                <div className={`font-black tracking-tight text-[var(--text-primary)] ${performanceMode ? 'text-7xl sm:text-8xl' : 'text-6xl sm:text-7xl'}`}>
                  {cur.chord}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-extrabold">
                    {cur.roman}
                  </span>
                  <span className="font-mono text-sm font-bold text-[var(--text-secondary)]">
                    {cur.jianpu}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {lang === 'zh' ? curChordObj.feelZh : curChordObj.feelEn}
                </p>
              </div>
            ) : viewMode === 'tab' ? (
              <div className="w-full flex flex-col items-center space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-black text-[var(--text-primary)]">{cur.chord}</span>
                  <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-bold">
                    {cur.roman} · {cur.jianpu}
                  </span>
                </div>
                <TabMeasureView
                  chordName={cur.chord}
                  beats={cur.beats}
                  activeBeat={beat}
                  playing={playing}
                  capo={capo}
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  {t('点击六线谱上任意品格圆点可单独听该弦原声（P拇指 · i食指 · m中指 · a无名指）', 'Tap any TAB fret circle to audition that single string')}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-3xl font-black text-[var(--text-primary)]">{cur.chord}</span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold">
                    {cur.roman}
                  </span>
                </div>
                <ChordDiagram
                  name={cur.chord}
                  frets={curChordObj.frets}
                  fingers={curChordObj.fingers}
                  barre={curChordObj.barre}
                  capo={capo}
                  size="lg"
                />
              </div>
            )}
          </div>

          {/* NEXT Preview Card */}
          <div className="sm:col-span-4 rounded-2xl bg-[var(--bg-soft)] p-3.5 flex sm:flex-col items-center justify-between sm:justify-center gap-3 border border-[var(--border-subtle)]">
            <div className="text-center">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                NEXT
              </div>
              <div className="text-2xl font-black text-[var(--text-primary)] mt-0.5">{next.chord}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">{next.roman}</div>
            </div>
            <ChordDiagram
              frets={nextChordObj.frets}
              fingers={nextChordObj.fingers}
              barre={nextChordObj.barre}
              capo={capo}
              size="sm"
            />
          </div>
        </div>

        {/* Performance Mode 4-Bar Stand Strip */}
        {performanceMode && (
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 pt-2">
            {upcomingBars.map((m, i) => (
              <div
                key={`${m.bar}-${i}`}
                className={`p-2 sm:p-3 rounded-2xl border text-center min-w-0 ${
                  i === 0
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-md'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent'
                }`}
              >
                <div className="text-[10px] font-bold opacity-75 truncate">m.{m.bar} · {m.roman}</div>
                <div className="text-sm sm:text-xl font-black mt-0.5 truncate">{m.chord}</div>
                <div className="text-[10px] sm:text-[11px] font-mono opacity-80 truncate">{m.jianpu}</div>
              </div>
            ))}
          </div>
        )}

        {/* Progressive Speed-Up Bar when active */}
        {progressiveOn && (
          <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/12 to-rose-500/12 border border-amber-500/25 flex items-center justify-between gap-3 text-xs">
            <div className="font-extrabold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
              {t(`越练越快进行中：当前 ${progPct}% 速度（已循环 ${progLoopsDone} 遍，每 2 遍 +10%）`, `Progressive: ${progPct}% (${progLoopsDone} loops, +10% every 2)`)}
            </div>
            <div className="flex gap-1">
              {[70, 80, 90, 100].map((p) => (
                <span
                  key={p}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    progPct >= p ? 'bg-[var(--accent)] text-white' : 'bg-black/10 dark:bg-white/10 text-[var(--text-muted)]'
                  }`}
                >
                  {p}%
                </span>
              ))}
            </div>
          </div>
        )}

        {/* AI Tips & Pattern Badge (Hidden in Distraction-Free Performance Mode) */}
        {!performanceMode && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div
              onClick={() => setTipIdx((i) => (i + 1) % tips.length)}
              className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 cursor-pointer flex items-start justify-between gap-2"
            >
              <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <strong className="mr-1.5">
                  <Sparkles className="w-3.5 h-3.5 inline mr-1" />
                  AI Tips ({tipIdx + 1}/{tips.length}):
                </strong>
                {tips[tipIdx]}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-violet-500/10 border border-violet-500/20 text-xs text-violet-900 dark:text-violet-200 flex items-center justify-between">
              <div>
                <span className="font-extrabold block">{t('识别到的和声套路', 'Harmonic Pattern')}</span>
                <span className="opacity-90">{lang === 'zh' ? song.patternNameZh : song.patternNameEn}</span>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 shrink-0">
                {capo > 0 ? `Capo ${capo}` : `Key ${song.key}`}
              </span>
            </div>
          </div>
        )}

        {micError && <div className="text-center text-xs font-semibold text-rose-500">{micError}</div>}
      </section>

      {/* Clickable Harmonic Progression Stream (Normal Mode) */}
      {!performanceMode && (
        <section className="surface-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
              {t('和声进行流（点段落标题可单段循环）', 'Progression Stream (Tap section to loop)')}
            </h2>
            {loopSectionIdx !== null && (
              <button onClick={() => setLoopSectionIdx(null)} className="text-xs font-bold text-[var(--accent)]">
                {t('取消循环', 'Clear Loop')}
              </button>
            )}
          </div>

          <div className="space-y-3">
            {song.sections.map((sec, sIdx) => {
              const isLooped = loopSectionIdx === sIdx;
              return (
                <div key={sec.id} className="space-y-1.5">
                  <button
                    onClick={() => setLoopSectionIdx((prev) => (prev === sIdx ? null : sIdx))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                      isLooped
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Repeat className="w-3 h-3" />
                    {lang === 'zh' ? sec.nameZh : sec.nameEn}
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    {sec.measures.map((m) => {
                      const globalIdx = flatMeasures.findIndex((fm) => fm.bar === m.bar);
                      const isActive = globalIdx === curIdx;
                      return (
                        <button
                          key={m.bar}
                          onClick={() => {
                            setCurIdx(globalIdx);
                            setBeat(0);
                            guitarSynth.strumChord(findChordByName(m.chord).frets, { capo });
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                            isActive
                              ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm scale-105'
                              : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent hover:border-[var(--accent)]/40'
                          }`}
                        >
                          <span>{m.chord}</span>
                          <span className="ml-1 opacity-65 text-[10px]">{m.roman}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Complete Transport & Pro Practice Bar */}
      <section className="surface-card rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={toggleStartStop}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md hover:opacity-95"
            >
              {playing || countInLeft > 0 ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              {playing || countInLeft > 0 ? t('暂停', 'Pause') : t('开始练习', 'Start')}
            </button>
            <button
              onClick={() => {
                stopTimers();
                setPlaying(false);
                setCurIdx(0);
                setBeat(0);
                setStreak(0);
              }}
              className="p-2.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]"
              title={t('重置', 'Reset')}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs font-extrabold">
            <button onClick={() => setBpm((b) => Math.max(40, b - 4))} className="p-1 rounded">
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="tabular-nums min-w-[66px] text-center">{bpm} BPM</span>
            <button onClick={() => setBpm((b) => Math.min(180, b + 4))} className="p-1 rounded">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs font-extrabold">
            <span className="text-[var(--text-muted)]">Capo</span>
            <button onClick={() => setCapo((c) => Math.max(0, c - 1))} className="p-1 rounded">
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="tabular-nums w-4 text-center text-[var(--accent)]">{capo}</span>
            <button onClick={() => setCapo((c) => Math.min(7, c + 1))} className="p-1 rounded">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Pro Toggles Row (Count-in + Progressive + Adaptive + Mic + Click + Guide + Bluetooth Pedal hint) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs font-bold">
          <button
            onClick={toggleProgressive}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${
              progressiveOn
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-secondary)]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {t('越练越快', 'Auto Speed-Up')}
          </button>

          <button
            onClick={() => setCountInEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border ${
              countInEnabled
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-muted)]'
            }`}
          >
            1·2·3·4 {t('预备拍', 'Count-In')}
          </button>

          <button
            onClick={() => {
              const nextVal = !adaptive;
              setAdaptive(nextVal);
              if (nextVal && !micOn) void toggleMic();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${
              adaptive
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-secondary)]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            {t('自适应流速', 'Adaptive')}
          </button>

          <button
            onClick={() => void toggleMic()}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${
              micOn
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-secondary)]'
            }`}
          >
            {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            {micOn ? t('麦克风开', 'Mic On') : t('收音', 'Mic')}
          </button>

          <button
            onClick={() => setMetronomeOn((v) => !v)}
            className={`px-3 py-1.5 rounded-full border ${
              metronomeOn
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-muted)]'
            }`}
          >
            🥁 {t('节拍', 'Click')}
          </button>

          <button
            onClick={() => setGuideAudioOn((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border ${
              guideAudioOn
                ? 'bg-violet-500/15 border-violet-500/35 text-violet-700 dark:text-violet-300'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-muted)]'
            }`}
          >
            {guideAudioOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {t('原声', 'Audio')}
          </button>

          {!performanceMode && (
            <Link
              to="/tools/tuner"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--accent)]"
            >
              <Gauge className="w-3.5 h-3.5" />
              {t('调音', 'Tuner')}
            </Link>
          )}

          <span className="ml-auto hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
            <Footprints className="w-3.5 h-3.5" />
            {t(`支持蓝牙翻页踏板 (←/→/Space) · 推荐 ${capoHint.bestShape} 指型+Capo ${capoHint.bestCapo}`, `Bluetooth Pedal Ready (←/→/Space)`)}
          </span>
        </div>
      </section>

      <ScoreExportModal
        song={song}
        capo={capo}
        open={exportOpen}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
};
