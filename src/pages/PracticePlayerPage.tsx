import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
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
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS, customSongToSongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { getCapoRecommendation, nameToPc, transposeChordName } from '../data/musicTheory';
import { guitarSynth } from '../audio/guitarSynth';
import { MicPitchListener, type PitchReading } from '../audio/pitchDetector';
import { ChordDiagram } from '../components/ChordDiagram';

export const PracticePlayerPage: React.FC = () => {
  const { id } = useParams();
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

  const [viewMode, setViewMode] = useState<'classic' | 'fretboard'>('fretboard');
  const [bpm, setBpm] = useState(song.bpm);
  const [capo, setCapo] = useState(song.capo);
  const [playing, setPlaying] = useState(false);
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
  const [adaptiveNotice, setAdaptiveNotice] = useState<string | null>(null);

  const micRef = useRef<MicPitchListener | null>(null);
  const timerRef = useRef<number | null>(null);
  const barMatchedRef = useRef(false);
  const sessionLoggedRef = useRef(false);

  const cur = flatMeasures[curIdx] ?? flatMeasures[0];
  const next = flatMeasures[(curIdx + 1) % flatMeasures.length];
  const curChordObj = findChordByName(cur.chord);
  const nextChordObj = findChordByName(next.chord);

  const tips = lang === 'zh' ? song.aiTipsZh : song.aiTipsEn;
  const capoHint = getCapoRecommendation(transposeChordName(song.key, capo));

  // Target pitch classes for current chord (+ capo) so Mic can verify live playing
  const targetPcs = useMemo(() => {
    const pcs = new Set<number>();
    curChordObj.frets.forEach((f, sIdx) => {
      if (f >= 0) {
        const midi = [40, 45, 50, 55, 59, 64][sIdx] + f + capo;
        pcs.add(((midi % 12) + 12) % 12);
      }
    });
    // Also accept root pitch class directly
    pcs.add((nameToPc(curChordObj.root) + capo) % 12);
    return pcs;
  }, [curChordObj, capo]);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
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
      setMicError(t('无法打开麦克风，请在浏览器/手机权限中允许录音权限', 'Microphone permission denied'));
    }
  };

  useEffect(() => {
    return () => {
      stopTimer();
      micRef.current?.stop();
    };
  }, []);

  // Main deterministic practice loop
  useEffect(() => {
    if (!playing) {
      stopTimer();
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
        // End of bar: check adaptive tempo & streak
        const matched = !micOn || barMatchedRef.current;
        if (matched) {
          setStreak((s) => s + 1);
          if (adaptive && micOn) {
            setBpm((prev) => {
              const nextBpm = Math.min(song.bpm + 16, prev + 2);
              if (nextBpm !== prev) setAdaptiveNotice(t('稳住了！自动 +2 BPM', 'Locked in! +2 BPM'));
              return nextBpm;
            });
          }
        } else {
          setStreak(0);
          if (adaptive && micOn) {
            setBpm((prev) => {
              const nextBpm = Math.max(48, prev - 4);
              setAdaptiveNotice(t('检测到停顿，自动降速 -4 BPM', 'Missed beat — easing -4 BPM'));
              return nextBpm;
            });
          }
        }
        barMatchedRef.current = false;
        setBarMatched(false);

        localBeat = 0;
        let nextIdx = localIdx + 1;
        if (loopSectionIdx !== null) {
          const secIndices = flatMeasures
            .map((m, i) => (m.sectionIdx === loopSectionIdx ? i : -1))
            .filter((i) => i >= 0);
          if (secIndices.length > 0 && (nextIdx > secIndices[secIndices.length - 1] || nextIdx < secIndices[0])) {
            nextIdx = secIndices[0];
          }
        } else if (nextIdx >= flatMeasures.length) {
          nextIdx = 0;
          if (!sessionLoggedRef.current) {
            sessionLoggedRef.current = true;
            logPractice('warmup', 5, song.id === 'canon-c' ? 'song' : undefined);
          }
        }
        localIdx = nextIdx;
        setCurIdx(localIdx);
      }

      setBeat(localBeat);
      fireBeat(localIdx, localBeat);
    }, beatMs);

    return () => stopTimer();
  }, [playing, bpm, metronomeOn, guideAudioOn, capo, loopSectionIdx, adaptive, micOn]);

  return (
    <div className="space-y-4">
      {/* Top Bar: Back + Beat Dots + Streak Flame */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => {
            setPlaying(false);
            navigate(`/score/${song.id}`);
          }}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--text-secondary)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="truncate max-w-[140px] sm:max-w-none">{song.title}</span>
        </button>

        {/* 4-Beat Pulse Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full surface-card">
          {Array.from({ length: cur.beats }).map((_, b) => (
            <div
              key={b}
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold transition-all ${
                playing && beat === b
                  ? b === 0
                    ? 'bg-[var(--accent)] text-white scale-110 shadow-sm'
                    : 'bg-cyan-500 text-white scale-105'
                  : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              {b + 1}
            </div>
          ))}
        </div>

        {/* Streak Flame */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-extrabold">
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span className="tabular-nums">{streak}</span>
          </div>
          <button
            onClick={() => setPosterOpen(true)}
            className="p-1.5 rounded-full surface-card text-amber-500"
            title={t('生成打卡战报', 'Practice Poster')}
          >
            <Award className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Central Stage: Current Chord (Classic vs V4.5 Fretboard) + NEXT Preview */}
      <section className="surface-card rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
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
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            {micOn && (
              <span
                className={`px-2.5 py-1 rounded-full ${
                  barMatched
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                }`}
              >
                🎤 {lastPitch ? `${lastPitch.noteName}${lastPitch.octave}` : t('监听中…', 'Listening...')}
                {barMatched ? ' ✓' : ''}
              </span>
            )}
            <span className="text-[var(--text-muted)]">
              m.{cur.bar}/{flatMeasures.length}
            </span>
          </div>
        </div>

        {/* Main Chord & NEXT Card */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-8 flex flex-col items-center justify-center py-2">
            {viewMode === 'classic' ? (
              <div className="text-center space-y-2 py-4">
                <div className="text-6xl sm:text-7xl font-black tracking-tight text-[var(--text-primary)]">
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

        {/* AI Tips Carousel & Harmonic Pattern Recognition */}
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

        {adaptiveNotice && (
          <div className="text-center text-xs font-bold text-cyan-600 dark:text-cyan-300">
            ⚡ {adaptiveNotice}
          </div>
        )}
        {micError && <div className="text-center text-xs font-semibold text-rose-500">{micError}</div>}
      </section>

      {/* Clickable Harmonic Progression Stream (Tap Section to Loop!) */}
      <section className="surface-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
            {t('和声进行流（点段落标题可单段循环）', 'Progression Stream (Tap section to loop)')}
          </h2>
          {loopSectionIdx !== null && (
            <button
              onClick={() => setLoopSectionIdx(null)}
              className="text-xs font-bold text-[var(--accent)]"
            >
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

      {/* Complete Transport & Control Bar */}
      <section className="surface-card rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Play / Reset */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md hover:opacity-95"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              {playing ? t('暂停', 'Pause') : t('开始练习', 'Start')}
            </button>
            <button
              onClick={() => {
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

          {/* BPM Stepper */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs font-extrabold">
            <button onClick={() => setBpm((b) => Math.max(40, b - 4))} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="tabular-nums min-w-[66px] text-center">{bpm} BPM</span>
            <button onClick={() => setBpm((b) => Math.min(180, b + 4))} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Capo Stepper */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs font-extrabold">
            <span className="text-[var(--text-muted)]">Capo</span>
            <button onClick={() => setCapo((c) => Math.max(0, c - 1))} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="tabular-nums w-4 text-center text-[var(--accent)]">{capo}</span>
            <button onClick={() => setCapo((c) => Math.min(7, c + 1))} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Toggle Pills Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs font-bold">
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
            {t('自适应流速', 'Adaptive Tempo')}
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
            {micOn ? t('麦克风已开', 'Mic On') : t('麦克风收音', 'Mic Listen')}
          </button>

          <button
            onClick={() => setMetronomeOn((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${
              metronomeOn
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-muted)]'
            }`}
          >
            🥁 {t('节拍器', 'Click')}
          </button>

          <button
            onClick={() => setGuideAudioOn((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${
              guideAudioOn
                ? 'bg-violet-500/15 border-violet-500/35 text-violet-700 dark:text-violet-300'
                : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-muted)]'
            }`}
          >
            {guideAudioOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {t('示范原声', 'Guide Audio')}
          </button>

          <Link
            to="/tools/tuner"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <Gauge className="w-3.5 h-3.5" />
            {t('调音', 'Tuner')}
          </Link>

          <span className="ml-auto text-[11px] text-[var(--text-muted)]">
            💡 {t(`推荐变调夹方案：${capoHint.bestShape} 指型 + Capo ${capoHint.bestCapo}`, `Capo Tip: ${capoHint.bestShape} shape + Capo ${capoHint.bestCapo}`)}
          </span>
        </div>
      </section>
    </div>
  );
};
