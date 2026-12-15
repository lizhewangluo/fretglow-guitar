import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Volume2, Minus, Plus, CheckCircle2, Music } from 'lucide-react';
import type { DrillItem } from '../data/drills';
import { useApp } from '../services/appState';
import { guitarSynth, type BackingStyle } from '../audio/guitarSynth';
import {
  CHROMATIC_SHARP,
  FINGER_COLORS,
  INTERVAL_NAMES,
  SCALES,
  STRING_LABELS,
  CIRCLE_OF_FIFTHS,
  midiToNoteName,
  nameToPc,
  stringFretToMidi,
} from '../data/musicTheory';
import { findChordByName } from '../data/chords';
import { ChordDiagram } from './ChordDiagram';

export const DrillWorkspace: React.FC<{ drill: DrillItem }> = ({ drill }) => {
  switch (drill.kind) {
    case 'spider':
      return <SpiderCrawlDrill key={drill.id} drill={drill} />;
    case 'strum':
      return <StrumPatternDrill key={drill.id} drill={drill} />;
    case 'chord-switch':
      return <ChordSwitchDrill key={drill.id} drill={drill} />;
    case 'rhythm-tap':
      return <RhythmTapDrill key={drill.id} drill={drill} />;
    case 'ear-interval':
    case 'ear-chord':
    case 'ear-root':
    case 'ear-function':
      return <EarQuizDrill key={drill.id} drill={drill} />;
    case 'fret-interval':
      return <FretIntervalDrill key={drill.id} drill={drill} />;
    case 'scale-improv':
      return <ScaleImprovDrill key={drill.id} drill={drill} />;
    case 'staff-read':
      return <StaffReadingDrill key={drill.id} drill={drill} />;
    case 'key-sig':
      return <KeySignatureDrill key={drill.id} drill={drill} />;
    default:
      return null;
  }
};

/* ==================== 1. SPIDER & CHROMATIC CRAWL ==================== */
const SpiderCrawlDrill: React.FC<{ drill: DrillItem }> = ({ drill }) => {
  const { t, logPractice } = useApp();
  const pattern = drill.fingerPattern ?? [1, 2, 3, 4];
  const [bpm, setBpm] = useState(drill.defaultBpm);
  const [baseFret, setBaseFret] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0); // 0..23 across 6 strings
  const [elapsed, setElapsed] = useState(0);
  const loggedRef = useRef(false);
  const bpmRef = useRef(bpm);
  const baseFretRef = useRef(baseFret);
  const stepRef = useRef(step);

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { baseFretRef.current = baseFret; }, [baseFret]);
  useEffect(() => { stepRef.current = step; }, [step]);

  const curString = Math.floor((step % 24) / 4); // 0=6E .. 5=1e
  const curFinger = pattern[step % 4];

  useEffect(() => {
    if (!playing) return;
    guitarSynth.unlock();
    let localStep = stepRef.current;
    let timerId: number | null = null;
    let cancelled = false;

    const playStep = (s: number) => {
      const strIdx = Math.floor((s % 24) / 4);
      const fing = pattern[s % 4];
      guitarSynth.playStringFret(strIdx, baseFretRef.current + fing - 1, { volume: 0.62 });
      guitarSynth.playMetronomeClick(s % 4 === 0 ? 'strong' : 'normal', 'wood', 0.35);
    };

    const tick = () => {
      if (cancelled) return;
      playStep(localStep);
      const ms = Math.round((60 / Math.max(40, bpmRef.current)) * 1000);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        localStep = (localStep + 1) % 24;
        stepRef.current = localStep;
        setStep(localStep);
        setElapsed((e) => e + ms / 1000);
        if (localStep === 23 && !loggedRef.current) {
          loggedRef.current = true;
          logPractice('warmup', 2, 'warmup');
        }
        tick();
      }, ms);
    };
    tick();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [playing, logPractice]);

  return (
    <div className="space-y-4">
      {/* Mini 6-string animated fretboard */}
      <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2 overflow-x-auto">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>
            {t('当前指法序列', 'Pattern')}: <strong className="text-cyan-300">{pattern.join(' - ')}</strong> · {t('起始品', 'Start Fret')} {baseFret}
          </span>
          <span className="font-mono">{elapsed.toFixed(0)}s</span>
        </div>
        <div className="space-y-2 pt-1">
          {[5, 4, 3, 2, 1, 0].map((sIdx) => (
            <div key={sIdx} className="flex items-center gap-2">
              <span className="w-7 text-[11px] font-bold text-slate-400">{STRING_LABELS[sIdx]}</span>
              <div className="flex-1 grid grid-cols-4 gap-1.5 relative">
                {[1, 2, 3, 4].map((offset) => {
                  const fretNum = baseFret + offset - 1;
                  const isActive = sIdx === curString && offset === curFinger;
                  const fColor = FINGER_COLORS[offset]?.hex ?? '#06B6D4';
                  return (
                    <button
                      key={offset}
                      onClick={() => guitarSynth.playStringFret(sIdx, fretNum)}
                      className={`h-9 rounded-xl border flex items-center justify-center text-xs font-extrabold transition-all ${
                        isActive
                          ? 'scale-105 text-white shadow-lg border-white'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                      }`}
                      style={isActive ? { backgroundColor: fColor } : undefined}
                    >
                      {isActive ? `指${offset} · ${fretNum}品` : `${fretNum}`}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-bold"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            {playing ? t('暂停', 'Pause') : t('开始爬格子', 'Start')}
          </button>
          <button
            onClick={() => { setPlaying(false); setStep(0); setElapsed(0); }}
            className="p-2.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-soft)]">
            <button onClick={() => setBpm((b) => Math.max(40, b - 4))}><Minus className="w-3.5 h-3.5" /></button>
            <span className="tabular-nums w-16 text-center">{bpm} BPM</span>
            <button onClick={() => setBpm((b) => Math.min(160, b + 4))}><Plus className="w-3.5 h-3.5" /></button>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-soft)]">
            <button onClick={() => setBaseFret((f) => Math.max(1, f - 1))}><Minus className="w-3.5 h-3.5" /></button>
            <span>{t(`${baseFret}品起`, `Fret ${baseFret}`)}</span>
            <button onClick={() => setBaseFret((f) => Math.min(9, f + 1))}><Plus className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 2. STRUMMING PATTERNS (ALT & FOLK) ==================== */
const StrumPatternDrill: React.FC<{ drill: DrillItem }> = ({ drill }) => {
  const { t, logPractice } = useApp();
  const strokes = drill.strumPattern ?? ['D', 'x', 'D', 'U', 'x', 'U', 'D', 'U'];
  const chords = drill.chordCycle ?? ['C', 'G', 'Am', 'Fmaj7'];
  const [bpm, setBpm] = useState(drill.defaultBpm);
  const [playing, setPlaying] = useState(false);
  const [clickOn, setClickOn] = useState(true);
  const [subStep, setSubStep] = useState(0); // 0..7 (8th notes)
  const [chordIdx, setChordIdx] = useState(0);
  const loggedRef = useRef(false);
  const bpmRef = useRef(bpm);
  const clickOnRef = useRef(clickOn);
  const subStepRef = useRef(subStep);
  const chordIdxRef = useRef(chordIdx);

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { clickOnRef.current = clickOn; }, [clickOn]);

  const curChord = findChordByName(chords[chordIdx]);

  useEffect(() => {
    if (!playing) return;
    guitarSynth.unlock();
    let s = subStepRef.current;
    let cIdx = chordIdxRef.current;
    let timerId: number | null = null;
    let cancelled = false;

    const trigger = (stepNow: number, chordNow: number) => {
      const sym = strokes[stepNow];
      const ch = findChordByName(chords[chordNow]);
      if (clickOnRef.current && stepNow % 2 === 0) {
        guitarSynth.playMetronomeClick(stepNow === 0 ? 'strong' : 'normal', 'wood', 0.45);
      }
      if (sym === 'D' || sym === 'U') {
        guitarSynth.strumChord(ch.frets, {
          direction: sym === 'D' ? 'down' : 'up',
          spreadSec: 0.022,
          volume: stepNow === 0 ? 0.58 : 0.44,
        });
      }
    };

    const tick = () => {
      if (cancelled) return;
      trigger(s, cIdx);
      const eighthMs = Math.round((60 / Math.max(48, bpmRef.current) / 2) * 1000);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        s = (s + 1) % strokes.length;
        if (s === 0) {
          cIdx = (cIdx + 1) % chords.length;
          chordIdxRef.current = cIdx;
          setChordIdx(cIdx);
          if (cIdx === 0 && !loggedRef.current) {
            loggedRef.current = true;
            logPractice('warmup', 3, 'warmup');
          }
        }
        subStepRef.current = s;
        setSubStep(s);
        tick();
      }, eighthMs);
    };
    tick();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [playing, logPractice]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-[var(--bg-soft)]">
        <ChordDiagram name={curChord.name} frets={curChord.frets} fingers={curChord.fingers} size="sm" showTitle />
        <div className="flex-1 w-full space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[var(--text-secondary)]">
              {t('和弦循环', 'Chords')}:{' '}
              {chords.map((c, i) => (
                <span
                  key={`${c}-${i}`}
                  className={`ml-1.5 px-2 py-0.5 rounded-md font-readout ${
                    i === chordIdx ? 'bg-[var(--accent)] text-white' : 'bg-black/5 dark:bg-white/10'
                  }`}
                >
                  {c}
                </span>
              ))}
            </span>
          </div>
          {/* 8th-Note Strum Arrows Grid (responsive 4-col on 375px, 8-col on sm+) */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-center">
            {strokes.map((sym, idx) => {
              const active = playing && subStep === idx;
              const beatLabel = idx % 2 === 0 ? `${idx / 2 + 1}` : '&';
              return (
                <div
                  key={idx}
                  className={`py-2.5 rounded-xl border flex flex-col items-center justify-center transition-all ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] scale-105 shadow-md'
                      : sym === 'x'
                        ? 'bg-transparent border-dashed border-[var(--border-subtle)] text-[var(--text-muted)]'
                        : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <span className="text-lg font-black leading-none">
                    {sym === 'D' ? '↓' : sym === 'U' ? '↑' : '·'}
                  </span>
                  <span className="text-[10px] font-bold mt-1 opacity-75">{beatLabel}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-bold"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            {playing ? t('暂停', 'Pause') : t('开始扫弦', 'Start')}
          </button>
          <button
            onClick={() => setClickOn((v) => !v)}
            className={`px-3 py-2 rounded-full text-xs font-bold border ${clickOn ? 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300' : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-muted)]'}`}
          >
            {t('节拍器', 'Metronome')}
          </button>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] text-xs font-bold">
          <button onClick={() => setBpm((b) => Math.max(48, b - 4))}><Minus className="w-3.5 h-3.5" /></button>
          <span className="tabular-nums w-16 text-center">{bpm} BPM</span>
          <button onClick={() => setBpm((b) => Math.min(150, b + 4))}><Plus className="w-3.5 h-3.5" /></button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. CHORD SWITCHING (OPEN & BARRE) ==================== */
const ChordSwitchDrill: React.FC<{ drill: DrillItem }> = ({ drill }) => {
  const { lang, t, logPractice } = useApp();
  const cycle = drill.chordCycle ?? ['C', 'G', 'Am', 'Fmaj7'];
  const [bpm, setBpm] = useState(drill.defaultBpm);
  const [playing, setPlaying] = useState(false);
  const [idx, setIdx] = useState(0);
  const [beat, setBeat] = useState(0);
  const [switches, setSwitches] = useState(0);

  const cur = findChordByName(cycle[idx]);
  const next = findChordByName(cycle[(idx + 1) % cycle.length]);
  const bpmRef = useRef(bpm);
  const beatRef = useRef(beat);
  const idxRef = useRef(idx);

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);

  useEffect(() => {
    if (!playing) return;
    guitarSynth.unlock();
    let b = beatRef.current;
    let i = idxRef.current;
    let timerId: number | null = null;
    let cancelled = false;

    guitarSynth.playMetronomeClick('strong', 'wood', 0.55);
    guitarSynth.strumChord(findChordByName(cycle[i]).frets, { volume: 0.55 });

    const scheduleNext = () => {
      if (cancelled) return;
      const beatMs = Math.round((60 / Math.max(40, bpmRef.current)) * 1000);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        b = (b + 1) % 4;
        beatRef.current = b;
        if (b === 0) {
          i = (i + 1) % cycle.length;
          idxRef.current = i;
          setIdx(i);
          setSwitches((sw) => {
            const nw = sw + 1;
            if (nw === 8) logPractice('warmup', 3, 'switch');
            return nw;
          });
          guitarSynth.strumChord(findChordByName(cycle[i]).frets, { volume: 0.55 });
        }
        setBeat(b);
        guitarSynth.playMetronomeClick(b === 0 ? 'strong' : 'normal', 'wood', 0.5);
        scheduleNext();
      }, beatMs);
    };
    scheduleNext();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [playing, logPractice]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center p-4 rounded-2xl bg-[var(--bg-soft)]">
        <div className="sm:col-span-7 flex flex-col items-center">
          <div className="flex items-center gap-2 mb-2">
            {[0, 1, 2, 3].map((b) => (
              <span
                key={b}
                className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                  playing && beat === b ? 'bg-[var(--accent)] text-white' : 'bg-black/5 dark:bg-white/10 text-[var(--text-muted)]'
                }`}
              >
                {b + 1}
              </span>
            ))}
          </div>
          <ChordDiagram name={cur.name} frets={cur.frets} fingers={cur.fingers} barre={cur.barre} size="lg" showTitle />
          <p className="mt-2 text-xs text-center text-[var(--text-secondary)]">
            {lang === 'zh' ? cur.tipZh : cur.tipEn}
          </p>
        </div>

        <div className="sm:col-span-5 flex flex-col items-center p-3 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">NEXT</span>
          <ChordDiagram name={next.name} frets={next.frets} fingers={next.fingers} barre={next.barre} size="sm" showTitle />
          <div className="mt-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            {t(`已连续切换 ${switches} 次`, `${switches} switches completed`)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-bold"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
          {playing ? t('暂停', 'Pause') : t('开始换和弦', 'Start')}
        </button>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] text-xs font-bold">
          <button onClick={() => setBpm((b) => Math.max(40, b - 4))}><Minus className="w-3.5 h-3.5" /></button>
          <span className="tabular-nums w-16 text-center">{bpm} BPM</span>
          <button onClick={() => setBpm((b) => Math.min(140, b + 4))}><Plus className="w-3.5 h-3.5" /></button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. ALL 7 RHYTHM TAP TIMING DRILLS ==================== */
const RhythmTapDrill: React.FC<{ drill: DrillItem }> = ({ drill }) => {
  const { t, logPractice } = useApp();
  const mode = drill.rhythmMode ?? 'basic4';
  const [bpm, setBpm] = useState(drill.defaultBpm);
  const [playing, setPlaying] = useState(false);
  const [bar, setBar] = useState(0);
  const [beat, setBeat] = useState(0);
  const [beatsPerBar, setBeatsPerBar] = useState(4);
  const [accentMask, setAccentMask] = useState<number[]>([0]);
  const [feedback, setFeedback] = useState<{ label: string; deltaMs: number; color: string } | null>(null);
  const [hits, setHits] = useState(0);
  const [perfects, setPerfects] = useState(0);

  const lastBeatTimeRef = useRef<number>(performance.now());
  const barGoodRef = useRef<number>(0);
  const bpmRef = useRef(bpm);
  const barRef = useRef(bar);

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);

  // Self-rescheduling scheduler reading live bpmRef — fixes accel/adaptive 0ms double-hit flam!
  useEffect(() => {
    if (!playing) return;
    guitarSynth.unlock();
    let b = 0;
    let curBar = barRef.current;
    let curBpb = mode === 'meter34' ? (curBar % 2 === 0 ? 4 : 3) : mode === 'poly32' ? 3 : 4;
    let localAccent = [...accentMask];
    let timerId: number | null = null;
    let cancelled = false;
    setBeatsPerBar(curBpb);

    const tick = () => {
      if (cancelled) return;
      const curBeatMs = (60 / Math.max(48, bpmRef.current)) * 1000;
      lastBeatTimeRef.current = performance.now();
      const isStrong = b === 0 || localAccent.includes(b);
      guitarSynth.playMetronomeClick(isStrong ? 'strong' : 'normal', mode === 'poly32' ? 'rim' : 'wood', 0.72);
      if (mode === 'syncopated') {
        guitarSynth.playMetronomeClick('sub', 'beep', 0.42, curBeatMs / 2000);
      }
      setBeat(b);
      b++;
      if (b >= curBpb) {
        b = 0;
        curBar++;
        barRef.current = curBar;
        setBar(curBar);
        if (mode === 'meter34') {
          curBpb = curBar % 2 === 0 ? 4 : 3;
          setBeatsPerBar(curBpb);
        }
        if (mode === 'random-accent') {
          const randIdx = 1 + Math.floor(Math.random() * 3);
          localAccent = [0, randIdx];
          setAccentMask(localAccent);
        }
        if (mode === 'accel' && curBar % 2 === 0) {
          const nextBpm = Math.min(160, bpmRef.current + 6);
          bpmRef.current = nextBpm;
          setBpm(nextBpm);
        }
        if (mode === 'adaptive') {
          const nextBpm =
            barGoodRef.current >= 2
              ? Math.min(155, bpmRef.current + 5)
              : Math.max(50, bpmRef.current - 5);
          bpmRef.current = nextBpm;
          setBpm(nextBpm);
          barGoodRef.current = 0;
        }
      }
      timerId = window.setTimeout(tick, (60 / Math.max(48, bpmRef.current)) * 1000);
    };

    tick();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [playing, mode]);

  const handleTap = () => {
    if (!playing) {
      setPlaying(true);
      return;
    }
    const now = performance.now();
    const beatMs = (60 / bpm) * 1000;
    const sinceLast = now - lastBeatTimeRef.current;
    // Distance to nearest beat (or off-beat in syncopated mode)
    const targetOffset = mode === 'syncopated' ? beatMs / 2 : 0;
    let diff = sinceLast - targetOffset;
    if (diff > beatMs / 2) diff -= beatMs;
    if (diff < -beatMs / 2) diff += beatMs;

    const absMs = Math.abs(diff);
    const deltaMs = Math.round(diff);
    setHits((h) => {
      const nextH = h + 1;
      if (nextH === 12) logPractice('rhythm', 2);
      return nextH;
    });

    if (absMs <= 65) {
      setPerfects((p) => p + 1);
      barGoodRef.current++;
      setFeedback({ label: t('完美命中！', 'PERFECT!'), deltaMs, color: 'text-emerald-500' });
    } else if (absMs <= 130) {
      barGoodRef.current++;
      setFeedback({
        label: deltaMs < 0 ? t('略早一点', 'Slightly Early') : t('略晚一点', 'Slightly Late'),
        deltaMs,
        color: 'text-amber-500',
      });
    } else {
      setFeedback({
        label: deltaMs < 0 ? t('抢拍太早', 'Too Early') : t('拖拍偏慢', 'Too Late'),
        deltaMs,
        color: 'text-rose-500',
      });
    }
    guitarSynth.playMetronomeClick('sub', 'beep', 0.45);
  };

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-2xl bg-[var(--bg-soft)] flex flex-col items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
          <span>{t(`当前拍号 ${beatsPerBar}/4`, `Meter ${beatsPerBar}/4`)}</span>
          <span>·</span>
          <span>{bpm} BPM</span>
          <span>·</span>
          <span className="text-emerald-600 dark:text-emerald-400">
            {t(`精准率 ${hits ? Math.round((perfects / hits) * 100) : 0}%`, `Accuracy ${hits ? Math.round((perfects / hits) * 100) : 0}%`)}
          </span>
        </div>

        {/* Visual Beat Lights */}
        <div className="flex items-center gap-3">
          {Array.from({ length: beatsPerBar }).map((_, b) => {
            const isAccent = accentMask.includes(b);
            const active = playing && beat === b;
            return (
              <div
                key={b}
                className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-black transition-all border-2 ${
                  active
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)] scale-110 shadow-md'
                    : isAccent
                      ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)]'
                }`}
              >
                <span>{b + 1}</span>
                {isAccent && <span className="text-[9px] font-bold">{t('重', 'ACC')}</span>}
              </div>
            );
          })}
        </div>

        {/* Big Tap Pad (Pointer + Space/Enter Keyboard Support) */}
        <button
          type="button"
          onPointerDown={handleTap}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.code === 'Space') {
              e.preventDefault();
              handleTap();
            }
          }}
          className="w-full max-w-xs py-5 rounded-[18px] bg-[var(--accent)] text-white font-bold text-[17px] shadow-sm active:scale-[0.98] transition select-none"
        >
          {playing ? t('跟着节拍敲击此处（或按空格）', 'TAP ON THE BEAT (or Space)') : t('点击开始并跟拍', 'START & TAP')}
        </button>

        {feedback && (
          <div className={`text-sm font-bold font-readout ${feedback.color}`}>
            {feedback.label} ({feedback.deltaMs > 0 ? `+${feedback.deltaMs}` : feedback.deltaMs} ms)
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--bg-card)] text-xs font-bold"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          {playing ? t('停止', 'Stop') : t('开始节拍', 'Start Click')}
        </button>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] text-xs font-bold">
          <button onClick={() => setBpm((b) => Math.max(48, b - 4))}><Minus className="w-3.5 h-3.5" /></button>
          <span className="tabular-nums w-16 text-center">{bpm} BPM</span>
          <button onClick={() => setBpm((b) => Math.min(160, b + 4))}><Plus className="w-3.5 h-3.5" /></button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. EAR TRAINING 10-QUESTION QUIZZES (4 DRILLS) ==================== */
interface QuizOption {
  id: string;
  labelZh: string;
  labelEn: string;
  play: () => void;
}

const EarQuizDrill: React.FC<{ drill: DrillItem }> = ({ drill }) => {
  const { lang, t, logPractice } = useApp();
  const [qNum, setQNum] = useState(1);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState<string | null>(null);
  const [seed, setSeed] = useState(0);
  const [finished, setFinished] = useState(false);

  const options: QuizOption[] = useMemo(() => {
    const baseMidi = 52 + (seed % 7); // E3..B3
    if (drill.kind === 'ear-interval') {
      const list = [
        { id: '2', semi: 2, zh: '大二度', en: 'Major 2nd' },
        { id: '3', semi: 3, zh: '小三度', en: 'Minor 3rd' },
        { id: '4', semi: 4, zh: '大三度', en: 'Major 3rd' },
        { id: '5', semi: 5, zh: '纯四度', en: 'Perfect 4th' },
        { id: '7', semi: 7, zh: '纯五度', en: 'Perfect 5th' },
        { id: '12', semi: 12, zh: '纯八度', en: 'Octave' },
      ];
      return list.map((x) => ({
        id: x.id,
        labelZh: x.zh,
        labelEn: x.en,
        play: () => {
          guitarSynth.playNote(baseMidi, { volume: 0.65 });
          guitarSynth.playNote(baseMidi + x.semi, { delaySec: 0.48, volume: 0.65 });
        },
      }));
    }
    if (drill.kind === 'ear-chord') {
      const list = [
        { id: 'C', zh: '大三和弦 (明亮)', en: 'Major (Bright)' },
        { id: 'Am', zh: '小三和弦 (忧伤)', en: 'Minor (Sad)' },
        { id: 'G7', zh: '属七和弦 (张力)', en: 'Dominant 7th' },
        { id: 'Cmaj7', zh: '大七和弦 (梦幻)', en: 'Major 7th' },
        { id: 'Dsus4', zh: '挂四和弦 (悬停)', en: 'Sus4' },
        { id: 'Bdim', zh: '减三和弦 (悬疑)', en: 'Diminished' },
      ];
      return list.map((x) => ({
        id: x.id,
        labelZh: x.zh,
        labelEn: x.en,
        play: () => guitarSynth.strumChord(findChordByName(x.id).frets, { volume: 0.58 }),
      }));
    }
    if (drill.kind === 'ear-root') {
      const roots = [
        { id: 'C', chord: 'C', zh: '根音 C (5弦3品)', en: 'Root C' },
        { id: 'G', chord: 'G', zh: '根音 G (6弦3品)', en: 'Root G' },
        { id: 'A', chord: 'Am', zh: '根音 A (5弦空弦)', en: 'Root A' },
        { id: 'E', chord: 'Em', zh: '根音 E (6弦空弦)', en: 'Root E' },
        { id: 'D', chord: 'D', zh: '根音 D (4弦空弦)', en: 'Root D' },
        { id: 'F', chord: 'F', zh: '根音 F (6弦1品)', en: 'Root F' },
      ];
      return roots.map((x) => ({
        id: x.id,
        labelZh: x.zh,
        labelEn: x.en,
        play: () => guitarSynth.strumChord(findChordByName(x.chord).frets, { volume: 0.58 }),
      }));
    }
    // ear-function (C major cadence -> target degree)
    const funcs = [
      { id: 'I', chord: 'C', zh: 'I 级 (家 · C)', en: 'I (Tonic C)' },
      { id: 'ii', chord: 'Dm', zh: 'ii 级 (柔和 · Dm)', en: 'ii (Dm)' },
      { id: 'iii', chord: 'Em', zh: 'iii 级 (静谧 · Em)', en: 'iii (Em)' },
      { id: 'IV', chord: 'Fmaj7', zh: 'IV 级 (远行 · F)', en: 'IV (Subdominant F)' },
      { id: 'V', chord: 'G7', zh: 'V 级 (悬崖 · G7)', en: 'V (Dominant G7)' },
      { id: 'vi', chord: 'Am', zh: 'vi 级 (深情 · Am)', en: 'vi (Am)' },
    ];
    return funcs.map((x) => ({
      id: x.id,
      labelZh: x.zh,
      labelEn: x.en,
      play: () => {
        // Play C reference first, then target degree
        guitarSynth.strumChord(findChordByName('C').frets, { volume: 0.45 });
        guitarSynth.strumChord(findChordByName(x.chord).frets, { delaySec: 0.9, volume: 0.6 });
      },
    }));
  }, [drill.kind, seed]);

  const target = options[(seed * 7 + qNum * 3) % options.length];

  const playQuestion = () => {
    guitarSynth.unlock();
    target.play();
  };

  const handleChoose = (optId: string) => {
    if (answered) return;
    setAnswered(optId);
    if (optId === target.id) setScore((s) => s + 1);
  };

  const nextQuestion = () => {
    if (qNum >= 10) {
      setFinished(true);
      logPractice('ear', 3);
      return;
    }
    setAnswered(null);
    setQNum((q) => q + 1);
    setSeed((s) => s + 1 + Math.floor(Math.random() * 5));
  };

  const restart = () => {
    setQNum(1);
    setScore(0);
    setAnswered(null);
    setFinished(false);
    setSeed((s) => s + 1);
  };

  if (finished) {
    return (
      <div className="p-6 rounded-2xl bg-[var(--bg-soft)] text-center space-y-3">
        <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
        <div className="text-xl font-extrabold text-[var(--text-primary)]">
          {t(`本轮完成！得分 ${score} / 10`, `Complete! Score ${score} / 10`)}
        </div>
        <button onClick={restart} className="px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-bold">
          {t('再来一轮', 'Play Again')}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
        <span>{t(`第 ${qNum} / 10 题`, `Question ${qNum} / 10`)}</span>
        <span className="text-emerald-600 dark:text-emerald-400">
          {t(`已答对 ${score} · 剩余 ${10 - qNum}`, `Correct ${score} · Left ${10 - qNum}`)}
        </span>
      </div>

      <div className="flex justify-center">
        <button
          onClick={playQuestion}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[var(--accent)] text-white font-extrabold text-sm shadow-md hover:scale-105 transition-transform"
        >
          <Volume2 className="w-5 h-5" />
          {t('播放题目原声（可反复重听）', 'Play Audio Prompt')}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {options.map((opt) => {
          const isTarget = opt.id === target.id;
          const isPicked = answered === opt.id;
          let cls = 'bg-[var(--bg-soft)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]';
          if (answered) {
            if (isTarget) cls = 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
            else if (isPicked) cls = 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
          }
          return (
            <button
              key={opt.id}
              onClick={() => handleChoose(opt.id)}
              className={`py-3 px-3 rounded-2xl border text-xs sm:text-sm font-bold transition-all ${cls}`}
            >
              {lang === 'zh' ? opt.labelZh : opt.labelEn}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="flex items-center justify-between pt-1">
          <span className={`text-xs font-extrabold ${answered === target.id ? 'text-emerald-600' : 'text-rose-500'}`}>
            {answered === target.id
              ? t('听辨准确', 'Spot on')
              : t(`正确答案：${target.labelZh}`, `Correct: ${target.labelEn}`)}
          </span>
          <button
            onClick={nextQuestion}
            className="px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--bg-card)] text-xs font-bold"
          >
            {qNum >= 10 ? t('查看成绩', 'Finish') : t('下一题 →', 'Next →')}
          </button>
        </div>
      )}
    </div>
  );
};

/* ==================== 6. FRETBOARD INTERVAL GEOMETRY DRILL ==================== */
const FretIntervalDrill: React.FC<{ drill: DrillItem }> = () => {
  const { lang, t, logPractice } = useApp();
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<{ s: number; f: number; ok: boolean } | null>(null);
  const [solvedThisRound, setSolvedThisRound] = useState(false);

  // Note: Grid renders higher strings (3G→6E) top-to-bottom, matching TAB orientation
  const targets = [
    { semi: 5, zh: '纯四度（上一弦同品）', en: 'Perfect 4th (1 string up, same fret)' },
    { semi: 7, zh: '纯五度（上一弦右 2 品）', en: 'Perfect 5th (1 string up, +2 frets)' },
    { semi: 4, zh: '大三度（上一弦左 1 品）', en: 'Major 3rd (1 string up, -1 fret)' },
    { semi: 12, zh: '纯八度（隔一弦右 2 品）', en: 'Octave (2 strings up, +2 frets)' },
  ];
  const rootString = round % 2 === 0 ? 0 : 1; // 6E or 5A
  const rootFret = 3 + (round % 4);
  const targetIv = targets[round % targets.length];
  const rootMidi = stringFretToMidi(rootString, rootFret);

  const handleCellClick = (sIdx: number, f: number) => {
    const clickedMidi = stringFretToMidi(sIdx, f);
    guitarSynth.playNote(rootMidi, { volume: 0.5 });
    guitarSynth.playNote(clickedMidi, { delaySec: 0.28, volume: 0.6 });
    const ok = clickedMidi - rootMidi === targetIv.semi;
    setPicked({ s: sIdx, f, ok });
    if (ok && !solvedThisRound) {
      setSolvedThisRound(true);
      setScore((sc) => {
        const n = sc + 1;
        if (n === 5) logPractice('ear', 2);
        return n;
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[var(--bg-soft)] text-xs sm:text-sm font-bold">
        <span>
          {t('请从青色根音出发，点出：', 'From the cyan root, tap: ')}{' '}
          <span className="text-[var(--accent)]">{lang === 'zh' ? targetIv.zh : targetIv.en}</span>
        </span>
        <span className="text-emerald-600 dark:text-emerald-400">
          {t(`已答对 ${score} 题`, `Score: ${score}`)}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-900 p-3.5 text-white overflow-x-auto">
        <div className="min-w-[440px] space-y-1.5">
          {[3, 2, 1, 0].map((sIdx) => (
            <div key={sIdx} className="flex items-center gap-1.5">
              <span className="w-7 text-[11px] font-bold text-slate-400">{STRING_LABELS[sIdx]}</span>
              <div className="flex-1 grid grid-cols-8 gap-1">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((f) => {
                  const isRoot = sIdx === rootString && f === rootFret;
                  const isPicked = picked?.s === sIdx && picked?.f === f;
                  return (
                    <button
                      key={f}
                      onClick={() => handleCellClick(sIdx, f)}
                      className={`h-8 rounded-lg text-[11px] font-bold border transition-all ${
                        isRoot
                          ? 'bg-cyan-500 border-white text-white shadow-md'
                          : isPicked
                            ? picked.ok
                              ? 'bg-emerald-500 border-white text-white'
                              : 'bg-rose-500 border-white text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {isRoot ? 'R' : `${f}`}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">
          {picked
            ? picked.ok
              ? t('几何位置完全正确', 'Exact fretboard geometry')
              : t('再试试看：上一弦同品是纯四度、右 2 品是纯五度', 'Try again — check the interval shape above root')
            : t('点击任意品格听双音并判断', 'Tap any fret cell to test')}
        </span>
        <button
          type="button"
          onClick={() => {
            setPicked(null);
            setSolvedThisRound(false);
            setRound((r) => r + 1);
          }}
          className="px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-semibold"
        >
          {t('换下一题', 'Next Target')}
        </button>
      </div>
    </div>
  );
};

/* ==================== 7. SCALE & PENTATONIC IMPROV + 4-STYLE BACKING TRACK ==================== */
const ScaleImprovDrill: React.FC<{ drill: DrillItem }> = () => {
  const { lang, t, logPractice } = useApp();
  const [root, setRoot] = useState('A');
  const [scaleId, setScaleId] = useState('pentatonic-minor');
  const [style, setStyle] = useState<BackingStyle>('blues');
  const [bpm, setBpm] = useState(90);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const [showGuide, setShowGuide] = useState(false);

  const scale = SCALES.find((s) => s.id === scaleId) ?? SCALES[0];
  const rootPc = nameToPc(root);
  const scalePcs = useMemo(() => new Set(scale.intervals.map((iv) => (rootPc + iv) % 12)), [rootPc, scale]);
  const bpmRef = useRef(bpm);
  const styleRef = useRef(style);
  const rootPcRef = useRef(rootPc);
  const isMajorRef = useRef(scale.intervals.includes(4));

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { styleRef.current = style; }, [style]);
  useEffect(() => { rootPcRef.current = rootPc; }, [rootPc]);
  useEffect(() => { isMajorRef.current = scale.intervals.includes(4); }, [scale]);

  useEffect(() => {
    if (!playing) return;
    guitarSynth.unlock();
    let b = 0;
    let bars = 0;
    let timerId: number | null = null;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      setBeat(b);
      guitarSynth.playBackingBeat(48 + rootPcRef.current, b, styleRef.current, 0.55, isMajorRef.current);
      const beatMs = Math.round((60 / Math.max(60, bpmRef.current)) * 1000);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        b = (b + 1) % 4;
        if (b === 0) {
          bars++;
          if (bars === 4) logPractice('scale', 3);
        }
        tick();
      }, beatMs);
    };
    tick();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [playing, logPractice]);

  const styles: { id: BackingStyle; zh: string; en: string }[] = [
    { id: 'pop', zh: '流行', en: 'Pop' },
    { id: 'rock', zh: '摇滚', en: 'Rock' },
    { id: 'blues', zh: '布鲁斯', en: 'Blues' },
    { id: 'jazz', zh: '爵士', en: 'Jazz' },
  ];

  return (
    <div className="space-y-4">
      {/* 12 Root Pills */}
      <div className="flex flex-wrap gap-1.5">
        {CHROMATIC_SHARP.map((n) => (
          <button
            key={n}
            onClick={() => setRoot(n)}
            className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border ${
              root === n
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent'
            }`}
          >
            {n}
          </button>
        ))}
      </div>

      {/* Scale Dropdown + Guide Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          value={scaleId}
          onChange={(e) => setScaleId(e.target.value)}
          className="px-3 py-2 rounded-xl surface-card text-xs sm:text-sm font-bold text-[var(--text-primary)]"
        >
          {SCALES.map((s) => (
            <option key={s.id} value={s.id}>
              {lang === 'zh' ? s.nameZh : s.nameEn}
            </option>
          ))}
        </select>

        <button
          onClick={() => setShowGuide((g) => !g)}
          className="px-3 py-2 rounded-xl bg-[var(--bg-soft)] text-xs font-bold text-[var(--text-primary)]"
        >
          {t('音阶指南与度数', 'Scale Guide')}
        </button>
      </div>

      {showGuide && (
        <div className="p-3.5 rounded-2xl bg-[var(--bg-soft)] space-y-2 text-xs">
          <p className="text-[var(--text-primary)] font-semibold">{lang === 'zh' ? scale.descZh : scale.descEn}</p>
          <div className="flex flex-wrap gap-1.5">
            {scale.intervals.map((iv) => {
              const note = CHROMATIC_SHARP[(rootPc + iv) % 12];
              return (
                <button
                  key={iv}
                  onClick={() => guitarSynth.playNote(60 + rootPc + iv)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] font-bold"
                >
                  {note} <span className="text-[var(--accent)]">{INTERVAL_NAMES[iv].degree}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[var(--text-secondary)]">{lang === 'zh' ? scale.tipZh : scale.tipEn}</p>
        </div>
      )}

      {/* Interactive 0-12 Fret Glowing Scale Fretboard */}
      <div className="rounded-2xl bg-slate-950 p-3.5 text-white overflow-x-auto">
        <div className="text-[11px] text-slate-400 mb-2 flex items-center justify-between">
          <span>{t('点击发光圆点直接试听即兴（红 = 根音，青 = 音阶内安全音）', 'Tap glowing dots to solo (Red = Root, Cyan = Safe Scale Notes)')}</span>
          <span>0–12 fr</span>
        </div>
        <div className="min-w-[600px] space-y-1.5">
          {[5, 4, 3, 2, 1, 0].map((sIdx) => (
            <div key={sIdx} className="flex items-center gap-1">
              <span className="w-7 text-[10px] font-bold text-slate-400">{STRING_LABELS[sIdx]}</span>
              <div className="flex-1 grid grid-cols-13 gap-1">
                {Array.from({ length: 13 }).map((_, f) => {
                  const midi = stringFretToMidi(sIdx, f);
                  const pc = midi % 12;
                  const inScale = scalePcs.has(pc);
                  const isRoot = pc === rootPc;
                  return (
                    <button
                      key={f}
                      onClick={() => guitarSynth.playNote(midi, { volume: 0.65 })}
                      className={`h-7 rounded-lg text-[10px] font-extrabold transition-transform active:scale-90 ${
                        isRoot
                          ? 'bg-[var(--accent)] text-white'
                          : inScale
                            ? 'bg-cyan-500/85 text-slate-950 hover:bg-cyan-400'
                            : 'bg-white/5 text-slate-600 hover:bg-white/10'
                      }`}
                    >
                      {inScale ? CHROMATIC_SHARP[pc] : f === 0 ? '0' : '·'}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex items-center gap-1 pt-1">
            <span className="w-7" />
            <div className="flex-1 grid grid-cols-13 gap-1 text-center text-[10px] font-bold text-slate-500">
              {Array.from({ length: 13 }).map((_, f) => (
                <span key={f} className={[3, 5, 7, 9, 12].includes(f) ? 'text-amber-400' : ''}>{f}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Built-in 4-Style Backing Track Bar */}
      <div className="p-3.5 rounded-2xl bg-[var(--bg-soft)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Music className="w-4 h-4 text-[var(--accent)]" />
          {styles.map((st) => (
            <button
              key={st.id}
              onClick={() => setStyle(st.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                style === st.id ? 'bg-[var(--text-primary)] text-[var(--bg-card)]' : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'zh' ? st.zh : st.en}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold">
            <button onClick={() => setBpm((b) => Math.max(60, b - 5))}><Minus className="w-3.5 h-3.5" /></button>
            <span className="tabular-nums w-14 text-center">{bpm} BPM</span>
            <button onClick={() => setBpm((b) => Math.min(140, b + 5))}><Plus className="w-3.5 h-3.5" /></button>
          </div>
          <button
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-extrabold"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {playing ? `${t('即兴伴奏中', 'Jamming')} (${beat + 1}/4)` : t('播放伴奏即兴', 'Start Backing')}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 8. TREBLE STAFF FLASHCARDS ==================== */
const STAFF_NOTES = [
  { name: 'C', midi: 60, y: 106, ledger: true },
  { name: 'D', midi: 62, y: 98, ledger: false },
  { name: 'E', midi: 64, y: 90, ledger: false },
  { name: 'F', midi: 65, y: 82, ledger: false },
  { name: 'G', midi: 67, y: 74, ledger: false },
  { name: 'A', midi: 69, y: 66, ledger: false },
  { name: 'B', midi: 71, y: 58, ledger: false },
  { name: 'C', midi: 72, y: 50, ledger: false },
  { name: 'D', midi: 74, y: 42, ledger: false },
  { name: 'E', midi: 76, y: 34, ledger: false },
  { name: 'F', midi: 77, y: 26, ledger: false },
];

const StaffReadingDrill: React.FC<{ drill: DrillItem }> = () => {
  const { t, logPractice } = useApp();
  const [idx, setIdx] = useState(2);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<'ok' | 'err' | null>(null);

  const cur = STAFF_NOTES[idx];

  const pick = (letter: string) => {
    if (result === 'ok') return;
    guitarSynth.playNote(cur.midi, { volume: 0.65 });
    const ok = letter === cur.name;
    setResult(ok ? 'ok' : 'err');
    if (ok) {
      setScore((s) => {
        const n = s + 1;
        if (n === 8) logPractice('scale', 2);
        return n;
      });
      window.setTimeout(() => {
        setResult(null);
        setIdx((prev) => (prev + 1 + Math.floor(Math.random() * 5)) % STAFF_NOTES.length);
      }, 650);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
        <span>{t('高音谱表音符识别（点字母作答并听音）', 'Identify the Treble Staff Note')}</span>
        <span className="text-emerald-600 dark:text-emerald-400">{t(`连对 ${score} 题`, `Score ${score}`)}</span>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[var(--border-subtle)] p-4 flex justify-center">
        <svg width="260" height="128" viewBox="0 0 260 128">
          {[26, 42, 58, 74, 90].map((y) => (
            <line key={y} x1="24" y1={y} x2="236" y2={y} strokeWidth="1.6" className="stroke-slate-400 dark:stroke-slate-500" />
          ))}
          {/* Crisp Vector Treble G-Clef Path (Never renders as tofu box on Windows/Android) */}
          <g fill="none" stroke="currentColor" className="text-[var(--text-primary)]" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M 52 96 C 46 96 42 91 44 85 C 46 79 54 78 57 84 C 60 91 53 99 44 98 C 34 97 30 85 35 73 C 40 61 56 50 57 34 C 58 24 53 16 49 16 C 45 16 44 26 46 40 L 53 104 C 54 111 49 115 44 114 C 40 113 39 109 42 107"
              strokeWidth="2.8"
            />
            <circle cx="42" cy="108" r="2.2" fill="currentColor" stroke="none" />
          </g>
          {cur.ledger && <line x1="136" y1="106" x2="176" y2="106" strokeWidth="2" className="stroke-slate-700 dark:stroke-slate-200" />}
          <ellipse
            cx="156"
            cy={cur.y}
            rx="11"
            ry="8"
            transform={`rotate(-18 156 ${cur.y})`}
            fill={result === 'ok' ? '#10B981' : result === 'err' ? '#EF4444' : '#FF2D55'}
          />
          <line
            x1={cur.y > 58 ? 166 : 146}
            y1={cur.y}
            x2={cur.y > 58 ? 166 : 146}
            y2={cur.y > 58 ? cur.y - 42 : cur.y + 42}
            stroke={result === 'ok' ? '#10B981' : result === 'err' ? '#EF4444' : '#FF2D55'}
            strokeWidth="2.5"
          />
        </svg>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((l) => (
          <button
            key={l}
            onClick={() => pick(l)}
            className="py-3 rounded-2xl surface-card font-extrabold text-sm hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            {l}
          </button>
        ))}
      </div>

      <div className="text-center text-xs text-[var(--text-muted)]">
        {result === 'err'
          ? t(`提示：这个音是 ${midiToNoteName(cur.midi, true)}`, `Hint: This note is ${midiToNoteName(cur.midi, true)}`)
          : t('间：F-A-C-E ｜ 线：E-G-B-D-F', 'Spaces: F-A-C-E | Lines: E-G-B-D-F')}
      </div>
    </div>
  );
};

/* ==================== 9. KEY SIGNATURE MASTERY ==================== */
const KeySignatureDrill: React.FC<{ drill: DrillItem }> = () => {
  const { t, logPractice } = useApp();
  const pool = CIRCLE_OF_FIFTHS.slice(0, 8); // C, G, D, A, E, B, F#, Db -> clean mix + F, Bb, Eb
  const keys = [CIRCLE_OF_FIFTHS[0], CIRCLE_OF_FIFTHS[1], CIRCLE_OF_FIFTHS[2], CIRCLE_OF_FIFTHS[3], CIRCLE_OF_FIFTHS[4], CIRCLE_OF_FIFTHS[11], CIRCLE_OF_FIFTHS[10], CIRCLE_OF_FIFTHS[9]];
  const [qIdx, setQIdx] = useState(1);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const cur = keys[qIdx % keys.length];
  void pool;

  const choose = (majorName: string) => {
    if (picked) return;
    setPicked(majorName);
    const ok = majorName === cur.major;
    guitarSynth.strumChord(findChordByName(cur.major).frets, { volume: 0.5 });
    if (ok) {
      setScore((s) => {
        const n = s + 1;
        if (n === 6) logPractice('scale', 2);
        return n;
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-2xl bg-[var(--bg-soft)] text-center space-y-2">
        <div className="text-xs font-bold text-[var(--text-muted)]">
          {t('看见这个调号，立刻报出对应大调与关系小调', 'Identify the Major Key for this Signature')}
        </div>
        <div className="text-5xl font-black text-[var(--accent)] tracking-tight py-2">
          {cur.accidentals === '0' ? t('0 升降号', '0 ♯/♭') : cur.accidentals}
        </div>
        <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
          {t(`答对 ${score} 题`, `Score ${score}`)}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {keys.map((k) => {
          const isAns = k.major === cur.major;
          const isPicked = picked === k.major;
          let cls = 'surface-card text-[var(--text-primary)]';
          if (picked) {
            if (isAns) cls = 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
            else if (isPicked) cls = 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
          }
          return (
            <button
              key={k.major}
              onClick={() => choose(k.major)}
              className={`py-3 rounded-2xl border text-xs sm:text-sm font-extrabold ${cls}`}
            >
              {k.major} / {k.minor}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="flex justify-between items-center">
          <span className="text-xs font-bold text-[var(--text-secondary)]">
            {cur.accidentals} = <strong>{cur.major} 大调 / {cur.minor} 关系小调</strong>
          </span>
          <button
            onClick={() => { setPicked(null); setQIdx((i) => i + 1); }}
            className="px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--bg-card)] text-xs font-bold"
          >
            {t('下一题 →', 'Next →')}
          </button>
        </div>
      )}
    </div>
  );
};
