import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Minus,
  Plus,
  Hand,
  RotateCcw,
  Volume2,
  Zap,
  TrendingUp,
  VolumeX,
  Bookmark,
  Trash2,
  Sparkles,
  Activity,
} from 'lucide-react';
import { useApp } from '../../services/appState';
import {
  guitarSynth,
  type MetronomeAccent,
  type MetronomeTone,
} from '../../audio/guitarSynth';
import { IosSegmentedControl, IosSwitch } from '../../components/IosPrimitives';

type MeterKey = '2/4' | '3/4' | '4/4' | '5/4' | '6/8' | '7/8' | '12/8';
type SubdivKey = '1' | '2' | '3' | '4' | 'swing' | 'backbeat';
type AccentLevel = 0 | 1 | 2 | 3; // 0=mute, 1=normal, 2=medium, 3=strong
type VisualStageMode = 'dial' | 'pendulum';
type DeckTab = 'rhythm' | 'trainer' | 'presets';

interface SavedMetronomePreset {
  id: string;
  name: string;
  bpm: number;
  meter: MeterKey;
  subdiv: SubdivKey;
  tone: MetronomeTone;
  swingPct: number;
}

const PRESETS_STORAGE_KEY = 'fretglow_metronome_presets_v1';

const DEFAULT_SAVED_PRESETS: SavedMetronomePreset[] = [
  { id: 'p-canon', name: '《卡农》慢练', bpm: 82, meter: '4/4', subdiv: '2', tone: 'wood', swingPct: 50 },
  { id: 'p-waltz', name: '民谣三拍圆舞曲', bpm: 88, meter: '3/4', subdiv: '1', tone: 'mech', swingPct: 50 },
  { id: 'p-blues', name: '蓝调摇摆 Shuffle', bpm: 96, meter: '4/4', subdiv: 'swing', tone: 'rim', swingPct: 66 },
  { id: 'p-backbeat', name: '2·4 反拍律动', bpm: 100, meter: '4/4', subdiv: 'backbeat', tone: 'cowbell', swingPct: 50 },
];

const METER_BEATS: Record<MeterKey, number> = {
  '2/4': 2,
  '3/4': 3,
  '4/4': 4,
  '5/4': 5,
  '6/8': 6,
  '7/8': 7,
  '12/8': 12,
};

const QUICK_SPEEDS = [
  { labelZh: '慢练', labelEn: 'Slow', bpm: 60 },
  { labelZh: '民谣', labelEn: 'Folk', bpm: 80 },
  { labelZh: '流行', labelEn: 'Pop', bpm: 96 },
  { labelZh: '摇滚', labelEn: 'Rock', bpm: 120 },
  { labelZh: '速弹', labelEn: 'Shred', bpm: 150 },
];

const TONE_OPTIONS: { id: MetronomeTone; zh: string; en: string }[] = [
  { id: 'wood', zh: '木鱼', en: 'Wood' },
  { id: 'mech', zh: '机械', en: 'Mech' },
  { id: 'rim', zh: '鼓边', en: 'Rim' },
  { id: 'cowbell', zh: '牛铃', en: 'Cowbell' },
  { id: 'hihat', zh: '踩镲', en: 'Hi-Hat' },
  { id: 'beep', zh: '电子', en: 'Beep' },
];

const SUBDIV_OPTIONS: { id: SubdivKey; symbol: string; zh: string; en: string }[] = [
  { id: '1', symbol: '♩', zh: '四分', en: '1/4' },
  { id: '2', symbol: '♫', zh: '八分', en: '1/8' },
  { id: '3', symbol: '3', zh: '三连音', en: 'Triplet' },
  { id: '4', symbol: '♬', zh: '十六分', en: '1/16' },
  { id: 'swing', symbol: '♪³', zh: '摇摆', en: 'Swing' },
  { id: 'backbeat', symbol: '2·4', zh: '反拍', en: 'Backbeat' },
];

// 24 bezel calibration ticks around the outer perimeter
const BEZEL_TICKS = Array.from({ length: 24 }, (_, i) => {
  const deg = (i / 24) * 360 - 90;
  const rad = (deg * Math.PI) / 180;
  return { i, rad };
});

function buildDefaultAccents(meter: MeterKey): AccentLevel[] {
  const count = METER_BEATS[meter];
  return Array.from({ length: count }, (_, idx) => {
    if (idx === 0) return 3;
    if (meter === '6/8' && idx === 3) return 2;
    if (meter === '5/4' && idx === 3) return 2;
    if (meter === '7/8' && (idx === 2 || idx === 4)) return 2;
    if (meter === '12/8' && (idx === 3 || idx === 6 || idx === 9)) return 2;
    if (meter === '4/4' && idx === 2) return 2;
    return 1;
  });
}

function getTempoMarking(bpm: number): { it: string; zh: string } {
  if (bpm < 56) return { it: 'Largo', zh: '广板' };
  if (bpm < 72) return { it: 'Adagio', zh: '柔板' };
  if (bpm < 92) return { it: 'Andante', zh: '行板' };
  if (bpm < 112) return { it: 'Moderato', zh: '中板' };
  if (bpm < 144) return { it: 'Allegro', zh: '快板' };
  if (bpm < 176) return { it: 'Vivace', zh: '急快板' };
  return { it: 'Presto', zh: '急板' };
}

function isBackbeatIndex(beatIdx: number, beatsPerBar: number): boolean {
  if (beatsPerBar === 4) return beatIdx === 1 || beatIdx === 3;
  if (beatsPerBar === 2) return beatIdx === 1;
  if (beatsPerBar === 3) return beatIdx === 1 || beatIdx === 2;
  if (beatsPerBar === 6) return beatIdx === 3;
  return beatIdx % 2 === 1;
}

function accentLevelToSynth(lvl: AccentLevel): MetronomeAccent | null {
  if (lvl === 3) return 'strong';
  if (lvl === 2) return 'medium';
  if (lvl === 1) return 'normal';
  return null;
}

export const MetronomePage: React.FC = () => {
  const { lang, t, logPractice } = useApp();

  const [bpm, setBpm] = useState(84);
  const [meter, setMeter] = useState<MeterKey>('4/4');
  const [subdiv, setSubdiv] = useState<SubdivKey>('1');
  const [swingPct, setSwingPct] = useState(64); // 50% straight -> 67% triplet shuffle
  const [tone, setTone] = useState<MetronomeTone>('wood');
  const [volume, setVolume] = useState(0.84);
  const [accents, setAccents] = useState<AccentLevel[]>(() => buildDefaultAccents('4/4'));
  const [stageMode, setStageMode] = useState<VisualStageMode>('dial');
  const [flashOn, setFlashOn] = useState(true);
  const [deckTab, setDeckTab] = useState<DeckTab>('rhythm');

  // Speed Trainer (自动渐进提速)
  const [trainerOn, setTrainerOn] = useState(false);
  const [trainerTargetBpm, setTrainerTargetBpm] = useState(120);
  const [trainerStepBpm, setTrainerStepBpm] = useState(5);
  const [trainerEveryBars, setTrainerEveryBars] = useState(4);

  // Gap Click Trainer (静音防飘训练)
  const [gapOn, setGapOn] = useState(false);
  const [gapPlayBars, setGapPlayBars] = useState(3);
  const [gapMuteBars, setGapMuteBars] = useState(1);

  // Saved Custom Presets
  const [savedPresets, setSavedPresets] = useState<SavedMetronomePreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_SAVED_PRESETS;
  });
  const [presetName, setPresetName] = useState('');

  // Live playback state
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const [barCount, setBarCount] = useState(1);
  const [isGapMutedBar, setIsGapMutedBar] = useState(false);
  const [flashPulse, setFlashPulse] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [tapHint, setTapHint] = useState<string | null>(null);

  const tapTimesRef = useRef<number[]>([]);
  const loggedRef = useRef(false);
  const bpmRef = useRef(bpm);
  const toneRef = useRef(tone);
  const volumeRef = useRef(volume);
  const subdivRef = useRef(subdiv);
  const swingPctRef = useRef(swingPct);
  const accentsRef = useRef(accents);
  const beatsPerBarRef = useRef(4);
  const subCountRef = useRef(1);
  const trainerRef = useRef({ on: trainerOn, target: trainerTargetBpm, step: trainerStepBpm, every: trainerEveryBars });
  const gapRef = useRef({ on: gapOn, play: gapPlayBars, mute: gapMuteBars });

  const sweepOrbRef = useRef<SVGCircleElement | null>(null);
  const pendulumArmRef = useRef<SVGGElement | null>(null);
  const barAnchorAudioTimeRef = useRef(0);
  const barDurationSecRef = useRef(3);
  const beatAnchorAudioTimeRef = useRef(0);
  const beatDurationSecRef = useRef(0.75);
  const beatParityRef = useRef(0);

  const beatsPerBar = METER_BEATS[meter];
  const subCount =
    subdiv === '2' || subdiv === 'swing'
      ? 2
      : subdiv === '3'
        ? 3
        : subdiv === '4'
          ? 4
          : 1;

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { toneRef.current = tone; }, [tone]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { swingPctRef.current = swingPct; }, [swingPct]);
  useEffect(() => { accentsRef.current = accents; }, [accents]);
  useEffect(() => {
    subdivRef.current = subdiv;
    subCountRef.current = subCount;
  }, [subdiv, subCount]);
  useEffect(() => {
    beatsPerBarRef.current = beatsPerBar;
    setBeat((prev) => prev % beatsPerBar);
  }, [beatsPerBar]);
  useEffect(() => {
    trainerRef.current = { on: trainerOn, target: trainerTargetBpm, step: trainerStepBpm, every: trainerEveryBars };
  }, [trainerOn, trainerTargetBpm, trainerStepBpm, trainerEveryBars]);
  useEffect(() => {
    gapRef.current = { on: gapOn, play: gapPlayBars, mute: gapMuteBars };
  }, [gapOn, gapPlayBars, gapMuteBars]);

  const handleSelectMeter = (nextMeter: MeterKey) => {
    setMeter(nextMeter);
    setAccents(buildDefaultAccents(nextMeter));
  };

  const cycleBeatAccent = (beatIndex: number) => {
    setAccents((prev) => {
      const next = [...prev];
      const cur = next[beatIndex] ?? 1;
      // Cycle: 3 (Strong) -> 2 (Medium) -> 1 (Normal) -> 0 (Mute) -> 3
      next[beatIndex] = (cur === 3 ? 2 : cur === 2 ? 1 : cur === 1 ? 0 : 3) as AccentLevel;
      const synthAccent = accentLevelToSynth(next[beatIndex]);
      if (synthAccent) {
        guitarSynth.unlock();
        guitarSynth.playMetronomeClick(synthAccent, toneRef.current, volumeRef.current * 0.75);
      }
      return next;
    });
  };

  const handleTapTempo = useCallback(() => {
    const now = performance.now();
    const list = tapTimesRef.current.filter((ts) => now - ts < 2600);
    list.push(now);
    tapTimesRef.current = list.slice(-6);
    guitarSynth.unlock();
    guitarSynth.playMetronomeClick('sub', toneRef.current, 0.55);
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) sum += list[i] - list[i - 1];
      const avgMs = sum / (list.length - 1);
      const calcBpm = Math.max(30, Math.min(240, Math.round(60000 / avgMs)));
      setBpm(calcBpm);
      setTapHint(`${calcBpm} BPM (${list.length} taps)`);
    } else {
      setTapHint(t('继续点第 2 下…', 'Tap again…'));
    }
  }, [t]);

  useEffect(() => {
    if (!tapHint) return;
    const id = window.setTimeout(() => setTapHint(null), 2200);
    return () => window.clearTimeout(id);
  }, [tapHint]);

  // Desktop & keyboard shortcuts (Space = Start/Stop, T = Tap, Arrows = ±1 BPM)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        handleTapTempo();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        setBpm((b) => Math.min(240, b + 1));
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setBpm((b) => Math.max(30, b - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTapTempo]);

  // True Web Audio Hardware-Clock Lookahead Scheduler (Supports Custom Accents, Swing, Speed Trainer & Gap Click!)
  useEffect(() => {
    if (!playing) {
      setIsGapMutedBar(false);
      if (sweepOrbRef.current) {
        sweepOrbRef.current.setAttribute('cx', '104');
        sweepOrbRef.current.setAttribute('cy', '20');
      }
      if (pendulumArmRef.current) {
        pendulumArmRef.current.setAttribute('transform', 'rotate(0 104 176)');
      }
      return;
    }

    guitarSynth.unlock();
    const lookaheadMs = 25;
    const scheduleAheadSec = 0.11;
    let nextNoteTime = guitarSynth.getAudioTime() + 0.04;
    let curBeat = 0;
    let curSub = 0;
    let barIdxZeroBased = 0;
    const visualTimers: number[] = [];
    let cancelled = false;

    setBarCount(1);
    setBeat(0);

    const scheduleStep = (
      beatIdx: number,
      subIdx: number,
      scheduledTime: number,
      barNumberZero: number,
      mutedByGap: boolean
    ) => {
      const nowAudio = guitarSynth.getAudioTime();
      const delaySec = Math.max(0, scheduledTime - nowAudio);
      const curSubdiv = subdivRef.current;
      const curTone = toneRef.current;
      const curVol = volumeRef.current;
      const bpb = beatsPerBarRef.current;
      const beatAccentLvl = accentsRef.current[beatIdx] ?? (beatIdx === 0 ? 3 : 1);

      if (!mutedByGap) {
        if (curSubdiv === 'backbeat') {
          if (subIdx === 0 && isBackbeatIndex(beatIdx, bpb) && beatAccentLvl > 0) {
            guitarSynth.playMetronomeClick('strong', curTone, curVol, delaySec);
          }
        } else if (subIdx === 0) {
          const synthAcc = accentLevelToSynth(beatAccentLvl);
          if (synthAcc) {
            guitarSynth.playMetronomeClick(synthAcc, curTone, curVol, delaySec);
          }
        } else if (beatAccentLvl > 0) {
          guitarSynth.playMetronomeClick('sub', curTone, curVol, delaySec);
        }
      }

      if (subIdx === 0) {
        const timerId = window.setTimeout(() => {
          if (cancelled) return;
          setBeat(beatIdx);
          setBarCount(barNumberZero + 1);
          setIsGapMutedBar(mutedByGap);
          beatAnchorAudioTimeRef.current = scheduledTime;
          beatDurationSecRef.current = 60 / Math.max(30, bpmRef.current);
          beatParityRef.current = (barNumberZero * bpb + beatIdx) % 2;

          if (beatIdx === 0) {
            barAnchorAudioTimeRef.current = scheduledTime;
            barDurationSecRef.current = (60 / Math.max(30, bpmRef.current)) * bpb;
            if (!mutedByGap && beatAccentLvl === 3) {
              setFlashPulse((p) => p + 1);
            }
          }
        }, Math.max(0, delaySec * 1000));
        visualTimers.push(timerId);
      }
    };

    barAnchorAudioTimeRef.current = nextNoteTime;
    barDurationSecRef.current = (60 / Math.max(30, bpmRef.current)) * beatsPerBarRef.current;
    beatAnchorAudioTimeRef.current = nextNoteTime;
    beatDurationSecRef.current = 60 / Math.max(30, bpmRef.current);

    const scheduler = () => {
      if (cancelled) return;
      const nowAudio = guitarSynth.getAudioTime();
      while (nextNoteTime < nowAudio + scheduleAheadSec) {
        const bpb = beatsPerBarRef.current;
        const sc = subCountRef.current;
        const curSubdiv = subdivRef.current;

        // Gap Click mute calculation
        const g = gapRef.current;
        const gapCycle = Math.max(1, g.play + g.mute);
        const mutedByGap = g.on && barIdxZeroBased % gapCycle >= g.play;

        scheduleStep(curBeat % bpb, curSub, nextNoteTime, barIdxZeroBased, mutedByGap);

        // Step duration (supports real swing offset on 2-subdivision swing mode!)
        const beatSec = 60 / Math.max(30, bpmRef.current);
        let stepSec = beatSec / Math.max(1, sc);
        if (curSubdiv === 'swing' && sc === 2) {
          const ratio = Math.max(0.5, Math.min(0.72, swingPctRef.current / 100));
          stepSec = curSub === 0 ? beatSec * ratio : beatSec * (1 - ratio);
        }

        nextNoteTime += stepSec;
        curSub += 1;
        if (curSub >= sc) {
          curSub = 0;
          curBeat += 1;
          if (curBeat >= bpb) {
            curBeat = 0;
            barIdxZeroBased += 1;

            // Speed Trainer auto-increment on bar boundary
            const tr = trainerRef.current;
            if (tr.on && barIdxZeroBased > 0 && barIdxZeroBased % Math.max(1, tr.every) === 0) {
              const curB = bpmRef.current;
              if (curB < tr.target) {
                const nextB = Math.min(tr.target, curB + tr.step);
                bpmRef.current = nextB;
                const tid = window.setTimeout(() => {
                  if (!cancelled) setBpm(nextB);
                }, Math.max(0, (nextNoteTime - guitarSynth.getAudioTime()) * 1000));
                visualTimers.push(tid);
              }
            }
          }
        }
      }
    };

    scheduler();
    const schedId = window.setInterval(scheduler, lookaheadMs);

    // 60fps smooth perimeter sweep orb & weighted mechanical pendulum
    let rafId = 0;
    const animateStage = () => {
      if (cancelled) return;
      const nowAudio = guitarSynth.getAudioTime();
      const dur = Math.max(0.2, barDurationSecRef.current);
      const frac = ((((nowAudio - barAnchorAudioTimeRef.current) % dur) + dur) % dur) / dur;
      const rad = (frac * 360 - 90) * (Math.PI / 180);
      const cx = 104 + Math.cos(rad) * 84;
      const cy = 104 + Math.sin(rad) * 84;
      if (sweepOrbRef.current) {
        sweepOrbRef.current.setAttribute('cx', cx.toFixed(2));
        sweepOrbRef.current.setAttribute('cy', cy.toFixed(2));
      }

      if (pendulumArmRef.current) {
        const bDur = Math.max(0.2, beatDurationSecRef.current);
        const bFrac = Math.max(0, Math.min(1, (nowAudio - beatAnchorAudioTimeRef.current) / bDur));
        const dir = beatParityRef.current === 0 ? 1 : -1;
        // Smooth cosine swing from -30° to +30° hitting extremes precisely on each beat!
        const angle = -dir * Math.cos(bFrac * Math.PI) * 30;
        pendulumArmRef.current.setAttribute('transform', `rotate(${angle.toFixed(2)} 104 176)`);
      }

      rafId = requestAnimationFrame(animateStage);
    };
    rafId = requestAnimationFrame(animateStage);

    const secId = window.setInterval(() => {
      setElapsedSec((prev) => {
        const n = prev + 1;
        if (n === 60 && !loggedRef.current) {
          loggedRef.current = true;
          logPractice('rhythm', 1);
        }
        return n;
      });
    }, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(schedId);
      window.clearInterval(secId);
      cancelAnimationFrame(rafId);
      visualTimers.forEach((id) => window.clearTimeout(id));
    };
  }, [playing, logPractice]);

  const saveCurrentPreset = () => {
    const label = presetName.trim() || `${bpm} BPM · ${meter}`;
    const item: SavedMetronomePreset = {
      id: `preset-${Date.now()}`,
      name: label,
      bpm,
      meter,
      subdiv,
      tone,
      swingPct,
    };
    const next = [item, ...savedPresets].slice(0, 12);
    setSavedPresets(next);
    setPresetName('');
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const deletePreset = (id: string) => {
    const next = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(next);
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const loadPreset = (p: SavedMetronomePreset) => {
    setBpm(p.bpm);
    setMeter(p.meter);
    setAccents(buildDefaultAccents(p.meter));
    setSubdiv(p.subdiv);
    setTone(p.tone);
    setSwingPct(p.swingPct);
  };

  const tempoTerm = useMemo(() => getTempoMarking(bpm), [bpm]);
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');
  // Physical counterweight height on pendulum rod: slow BPM = higher bob (y=58), fast BPM = lower bob (y=138)
  const bobY = 58 + ((bpm - 30) / 210) * 80;

  return (
    <div className="space-y-3.5 max-w-xl landscape-expand mx-auto">
      {/* Studio Pro Metronome Primary Stage */}
      <section
        className="surface-card rounded-[24px] p-4 sm:p-5 text-center space-y-3.5 relative overflow-hidden transition-shadow duration-200"
        style={
          playing
            ? {
                boxShadow: isGapMutedBar
                  ? '0 14px 36px -10px rgba(255, 149, 0, 0.28), 0 0 0 1px rgba(255, 149, 0, 0.32)'
                  : flashOn && beat === 0
                    ? '0 16px 40px -8px rgba(250, 45, 72, 0.38), 0 0 0 1.5px rgba(250, 45, 72, 0.36)'
                    : '0 14px 36px -10px rgba(250, 45, 72, 0.2), 0 0 0 1px rgba(250, 45, 72, 0.18)',
              }
            : undefined
        }
      >
        {/* Downbeat Ambient Visual Flash */}
        <span
          key={flashPulse}
          aria-hidden="true"
          className={`pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full blur-3xl transition-opacity duration-300 ${
            playing && flashOn
              ? isGapMutedBar
                ? 'bg-[#FF9500]/22 opacity-100'
                : beat === 0
                  ? 'bg-[#FA2D48]/30 opacity-100'
                  : 'bg-[#FA2D48]/12 opacity-80'
              : 'opacity-0'
          }`}
        />

        {/* Top Telemetry + Dial/Pendulum + Flash Toggles */}
        <div className="relative flex items-center justify-between gap-2 text-[11px] font-semibold">
          <div className="inline-flex items-center gap-1.5 font-readout text-[var(--text-muted)]">
            <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold">
              {meter}
            </span>
            <span>
              {tempoTerm.it} · {tempoTerm.zh}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStageMode((m) => (m === 'dial' ? 'pendulum' : 'dial'))}
              className="h-6 px-2.5 rounded-full bg-[var(--bg-soft)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 transition"
            >
              <Activity className="w-3 h-3 text-[var(--accent)]" />
              {stageMode === 'dial' ? t('切换摆锤', 'Pendulum') : t('切换表盘', 'Dial')}
            </button>
            <button
              type="button"
              onClick={() => setFlashOn((v) => !v)}
              aria-label={t('视觉闪拍', 'Visual flash')}
              className={`h-6 px-2 rounded-full text-[11px] font-semibold inline-flex items-center gap-0.5 transition ${
                flashOn
                  ? 'bg-[#FF9500]/15 text-[#D97706]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              <Zap className="w-3 h-3" />
              {t('闪拍', 'Flash')}
            </button>
            <span className="font-readout text-[var(--text-muted)] pl-0.5">
              {mm}:{ss}
            </span>
            {elapsedSec > 0 && (
              <button
                type="button"
                onClick={() => {
                  setElapsedSec(0);
                  loggedRef.current = false;
                }}
                aria-label={t('重置计时', 'Reset timer')}
                className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Active Trainer / Gap-Click Live Status Banner */}
        {(trainerOn || gapOn) && (
          <div className="relative flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
            {trainerOn && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#007AFF]/12 text-[#007AFF] inline-flex items-center gap-1 font-readout">
                <TrendingUp className="w-3 h-3" />
                {t(
                  `提速中：第 ${barCount} 小节 · 每 ${trainerEveryBars} 小节 +${trainerStepBpm} → ${trainerTargetBpm}`,
                  `Trainer: Bar ${barCount} · +${trainerStepBpm} every ${trainerEveryBars} bars → ${trainerTargetBpm}`
                )}
              </span>
            )}
            {gapOn && (
              <span
                className={`px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                  isGapMutedBar
                    ? 'bg-[#FF9500] text-white animate-pulse'
                    : 'bg-[#FF9500]/14 text-[#D97706]'
                }`}
              >
                <VolumeX className="w-3 h-3" />
                {isGapMutedBar
                  ? t('静音稳拍考验中！心里默数', 'SILENT BAR — HOLD THE GROOVE!')
                  : t(`静音训练：响 ${gapPlayBars} 停 ${gapMuteBars} 小节`, `Gap: ${gapPlayBars} on / ${gapMuteBars} mute`)}
              </span>
            )}
          </div>
        )}

        <div className="landscape-instrument-split space-y-3.5">
          {/* Dial OR Real 60fps Weighted Mechanical Pendulum */}
          <div className="flex flex-col items-center">
            {stageMode === 'dial' ? (
              <div className="relative w-[178px] h-[178px] sm:w-[202px] sm:h-[202px] flex items-center justify-center">
                <svg viewBox="0 0 208 208" className="w-full h-full select-none">
                  <circle
                    cx="104"
                    cy="104"
                    r="84"
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="2"
                  />

                  {BEZEL_TICKS.map(({ i, rad }) => {
                    const isQuad = i % 6 === 0;
                    const r1 = isQuad ? 74 : 78;
                    const r2 = 84;
                    return (
                      <line
                        key={i}
                        x1={104 + Math.cos(rad) * r1}
                        y1={104 + Math.sin(rad) * r1}
                        x2={104 + Math.cos(rad) * r2}
                        y2={104 + Math.sin(rad) * r2}
                        stroke="var(--text-muted)"
                        strokeWidth={isQuad ? 1.5 : 0.9}
                        opacity={isQuad ? 0.55 : 0.25}
                      />
                    );
                  })}

                  {playing && (
                    <circle
                      ref={sweepOrbRef}
                      cx="104"
                      cy="20"
                      r="4.5"
                      fill={isGapMutedBar ? '#FF9500' : 'var(--accent)'}
                    />
                  )}

                  {/* Clickable Beat Nodes around outer bezel (tap to cycle accent!) */}
                  {Array.from({ length: beatsPerBar }).map((_, b) => {
                    const rad = ((b / beatsPerBar) * 360 - 90) * (Math.PI / 180);
                    const x = 104 + Math.cos(rad) * 84;
                    const y = 104 + Math.sin(rad) * 84;
                    const lvl = accents[b] ?? 1;
                    const active = playing && beat === b;
                    const backbeatTarget = subdiv === 'backbeat' && isBackbeatIndex(b, beatsPerBar);
                    const nodeR = beatsPerBar > 7 ? (active ? 10.5 : 8.5) : active ? 13.5 : 10.5;
                    const fill = active
                      ? isGapMutedBar
                        ? '#FF9500'
                        : lvl === 3
                          ? '#FA2D48'
                          : lvl === 2
                            ? '#FF9500'
                            : '#007AFF'
                      : lvl === 0
                        ? 'var(--bg-card)'
                        : backbeatTarget
                          ? '#FF9500'
                          : lvl === 3
                            ? 'rgba(250, 45, 72, 0.16)'
                            : lvl === 2
                              ? 'rgba(255, 149, 0, 0.16)'
                              : 'var(--bg-card)';
                    const stroke = active
                      ? fill
                      : lvl === 0
                        ? 'var(--border-subtle)'
                        : lvl === 3
                          ? '#FA2D48'
                          : lvl === 2
                            ? '#FF9500'
                            : 'var(--border-subtle)';
                    const textFill = active
                      ? '#FFFFFF'
                      : lvl === 0
                        ? 'var(--text-muted)'
                        : lvl === 3
                          ? '#FA2D48'
                          : lvl === 2
                            ? '#D97706'
                            : 'var(--text-secondary)';
                    return (
                      <g
                        key={b}
                        onClick={() => cycleBeatAccent(b)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={x}
                          cy={y}
                          r={nodeR}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={lvl === 0 ? 1.2 : 1.7}
                          strokeDasharray={lvl === 0 ? '2 2' : undefined}
                        />
                        <text
                          x={x}
                          y={y + 3.5}
                          textAnchor="middle"
                          fill={textFill}
                          fontSize={beatsPerBar > 7 ? '9' : '10.5'}
                          fontWeight="800"
                          className="font-readout"
                        >
                          {b + 1}
                        </text>
                      </g>
                    );
                  })}

                  <circle
                    cx="104"
                    cy="104"
                    r="54"
                    fill="var(--bg-card)"
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[36px] sm:text-[42px] leading-none font-black font-readout tracking-tight text-[var(--text-primary)]">
                    {bpm}
                  </span>
                  <span className="mt-1 text-[10.5px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
                    {tapHint || `BPM · #${barCount}`}
                  </span>
                </div>
              </div>
            ) : (
              /* Classic Weighted Wooden Metronome Pendulum Stage */
              <div className="relative w-[196px] h-[188px] flex flex-col items-center justify-center">
                <svg viewBox="0 0 208 196" className="w-full h-full select-none">
                  <defs>
                    <linearGradient id="fgMetroBody" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#633620" />
                      <stop offset="55%" stopColor="#3E2012" />
                      <stop offset="100%" stopColor="#231008" />
                    </linearGradient>
                    <linearGradient id="fgBrassBob" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FEF08A" />
                      <stop offset="50%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#B45309" />
                    </linearGradient>
                  </defs>

                  {/* Wooden Pyramid Case */}
                  <path
                    d="M 74 22 Q 104 12, 134 22 L 166 184 Q 168 192, 158 192 L 50 192 Q 40 192, 42 184 Z"
                    fill="url(#fgMetroBody)"
                    stroke="#D6B28D"
                    strokeWidth="1.8"
                  />
                  {/* Subtle Walnut Woodgrain Streaks on Metronome Case */}
                  <g opacity="0.2" stroke="#180904" fill="none" strokeLinecap="round">
                    <path d="M 68 35 Q 60 110, 56 178" strokeWidth="2.1" />
                    <path d="M 78 26 Q 73 108, 66 178" strokeWidth="1.4" />
                    <path d="M 130 26 Q 136 108, 142 178" strokeWidth="1.5" />
                    <path d="M 140 35 Q 148 110, 153 178" strokeWidth="2.0" />
                  </g>
                  {/* Recessed Cream Tempo Scale Faceplate */}
                  <path
                    d="M 85 34 L 123 34 L 138 164 L 70 164 Z"
                    fill="#F8F3EA"
                    opacity="0.92"
                  />
                  {/* Scale graduation lines */}
                  {[52, 72, 92, 112, 132, 150].map((y) => (
                    <line key={y} x1="86" y1={y} x2="122" y2={y} stroke="#94A3B8" strokeWidth="1" opacity="0.55" />
                  ))}
                  {/* Animated 60fps Pendulum Rod + Sliding Brass Weight */}
                  <g ref={pendulumArmRef} transform="rotate(0 104 176)">
                    <line x1="104" y1="176" x2="104" y2="28" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" />
                    <polygon
                      points={`93,${bobY - 9} 115,${bobY - 9} 111,${bobY + 11} 97,${bobY + 11}`}
                      fill="url(#fgBrassBob)"
                      stroke="#78350F"
                      strokeWidth="1.2"
                    />
                    <circle cx="104" cy={bobY} r="2.2" fill="#FFFBEB" />
                  </g>
                  {/* Base Pivot Cover */}
                  <path d="M 52 164 L 156 164 L 162 190 L 46 190 Z" fill="#2A140B" />
                  <circle cx="104" cy="176" r="6" fill="#FA2D48" stroke="#FFFFFF" strokeWidth="1.6" />
                </svg>
                <div className="mt-0.5 text-[15px] font-black font-readout text-[var(--text-primary)]">
                  {bpm} BPM · {t(`第 ${barCount} 小节`, `Bar ${barCount}`)}
                </div>
              </div>
            )}
          </div>

          {/* Right/Bottom Controls: Interactive Accent Step Sequencer + Speed + Transport */}
          <div className="space-y-3 text-center">
            {/* Interactive Tap-to-Cycle Beat Accent Sequencer */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10.5px] font-semibold text-[var(--text-muted)] px-0.5">
                <span className="whitespace-nowrap">{t('强弱拍（点按切换）', 'BEAT ACCENTS (TAP)')}</span>
                <span className="font-readout whitespace-nowrap shrink-0">
                  {t('红强 · 橙中 · 蓝常 · 灰静', 'Strong · Med · Norm · Mute')}
                </span>
              </div>
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${Math.min(beatsPerBar, 12)}, minmax(0, 1fr))` }}
              >
                {accents.slice(0, beatsPerBar).map((lvl, idx) => {
                  const isNow = playing && beat === idx;
                  const barHeight = lvl === 3 ? '100%' : lvl === 2 ? '68%' : lvl === 1 ? '38%' : '14%';
                  const barColor =
                    lvl === 3
                      ? '#FA2D48'
                      : lvl === 2
                        ? '#FF9500'
                        : lvl === 1
                          ? '#007AFF'
                          : 'var(--border-subtle)';
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => cycleBeatAccent(idx)}
                      aria-label={t(`第 ${idx + 1} 拍重音`, `Beat ${idx + 1} accent`)}
                      className={`h-11 rounded-[10px] p-1 flex flex-col items-center justify-end gap-0.5 transition-all active:scale-90 border ${
                        isNow
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] scale-[1.04]'
                          : 'bg-[var(--bg-soft)] border-transparent'
                      }`}
                    >
                      <div className="w-full flex-1 flex items-end justify-center">
                        <span
                          className="w-full max-w-[18px] rounded-[4px] transition-all duration-150"
                          style={{
                            height: barHeight,
                            backgroundColor: isNow && isGapMutedBar ? '#FF9500' : barColor,
                            opacity: lvl === 0 ? 0.35 : isNow ? 1 : 0.78,
                          }}
                        />
                      </div>
                      <span className="text-[9.5px] font-bold font-readout leading-none text-[var(--text-muted)]">
                        {idx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Precision BPM Slider + -5 / -1 / +1 / +5 Steppers */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBpm((b) => Math.max(30, b - 5))}
                className="h-9 px-2 rounded-[10px] bg-[var(--bg-soft)] text-[11.5px] font-bold font-readout text-[var(--text-secondary)] active:scale-90 transition"
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => setBpm((b) => Math.max(30, b - 1))}
                aria-label={t('减慢 1 BPM', 'Decrease BPM by 1')}
                className="w-9 h-9 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center text-[var(--text-primary)] active:scale-90 transition shrink-0"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={30}
                max={240}
                value={bpm}
                aria-label="BPM"
                onChange={(e) => setBpm(Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => setBpm((b) => Math.min(240, b + 1))}
                aria-label={t('加快 1 BPM', 'Increase BPM by 1')}
                className="w-9 h-9 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center text-[var(--text-primary)] active:scale-90 transition shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setBpm((b) => Math.min(240, b + 5))}
                className="h-9 px-2 rounded-[10px] bg-[var(--bg-soft)] text-[11.5px] font-bold font-readout text-[var(--text-secondary)] active:scale-90 transition"
              >
                +5
              </button>
            </div>

            {/* 5 Everyday Style Tempo Chips */}
            <div className="grid grid-cols-5 gap-1.5">
              {QUICK_SPEEDS.map((p) => {
                const active = Math.abs(bpm - p.bpm) <= 3;
                return (
                  <button
                    key={p.bpm}
                    type="button"
                    onClick={() => setBpm(p.bpm)}
                    className={`py-1.5 rounded-[11px] text-[11.5px] font-semibold border transition ${
                      active
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div>{lang === 'zh' ? p.labelZh : p.labelEn}</div>
                    <div className="text-[10.5px] font-readout opacity-85">{p.bpm}</div>
                  </button>
                );
              })}
            </div>

            {/* Primary Play/Stop & Tap Tempo */}
            <div className="flex items-center justify-center gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-8 h-11 rounded-full text-white text-[15px] font-bold active:scale-95 transition"
                style={{
                  background: playing
                    ? 'linear-gradient(135deg, #1E293B 0%, #334155 100%)'
                    : 'linear-gradient(135deg, #FA2D48 0%, #FF5E3A 100%)',
                  boxShadow: playing ? undefined : '0 8px 20px -6px rgba(250, 45, 72, 0.5)',
                }}
              >
                {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                {playing ? t('停止节拍', 'Stop') : t('开始节拍', 'Start')}
              </button>
              <button
                type="button"
                onClick={handleTapTempo}
                className="inline-flex items-center gap-1.5 px-5 h-11 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[14px] font-semibold text-[var(--text-primary)] active:scale-95 transition shrink-0"
              >
                <Hand className="w-4 h-4 text-[var(--accent)]" />
                {t('连点测速', 'Tap BPM')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Pro Rhythm Studio 3-Tab Deck (Directly Accessible, Zero Buried Dropdowns) */}
      <section className="ios-group p-4 space-y-3.5">
        <IosSegmentedControl
          size="sm"
          value={deckTab}
          onChange={setDeckTab}
          options={[
            { value: 'rhythm', label: t('拍号 · 细分 · 音色', 'Meter & Tone') },
            { value: 'trainer', label: t('提速 & 静音练', 'Pro Trainers') },
            { value: 'presets', label: t(`我的预设 (${savedPresets.length})`, `Presets (${savedPresets.length})`) },
          ]}
        />

        {deckTab === 'rhythm' && (
          <div className="space-y-3.5 text-xs">
            {/* Meter Pills */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--text-muted)]">
                {t('拍号（含复拍子与奇数拍）', 'TIME SIGNATURE')}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {(['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'] as MeterKey[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectMeter(m)}
                    className={`h-8 rounded-[9px] font-readout font-bold text-[12px] transition ${
                      meter === m
                        ? 'bg-[var(--accent)] text-white shadow-xs'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Subdivision Visual Pills */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--text-muted)]">
                {t('节奏细分与律动', 'SUBDIVISION & GROOVE')}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {SUBDIV_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSubdiv(opt.id)}
                    className={`py-2 px-1 rounded-[10px] flex flex-col items-center justify-center gap-0.5 transition ${
                      subdiv === opt.id
                        ? 'bg-[var(--text-primary)] text-[var(--bg-card)] shadow-xs'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="text-[15px] font-bold leading-none">{opt.symbol}</span>
                    <span className="text-[10.5px] font-semibold leading-none mt-0.5">
                      {lang === 'zh' ? opt.zh : opt.en}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Swing Ratio Slider (visible when Swing is selected) */}
            {subdiv === 'swing' && (
              <div className="p-2.5 rounded-[12px] bg-[var(--bg-soft)] flex items-center gap-3">
                <span className="text-[11.5px] font-bold text-[var(--accent)] shrink-0 font-readout">
                  {t(`摇摆度 ${swingPct}%`, `Swing ${swingPct}%`)}
                </span>
                <input
                  type="range"
                  min={52}
                  max={70}
                  value={swingPct}
                  onChange={(e) => setSwingPct(Number(e.target.value))}
                  aria-label={t('摇摆比例', 'Swing ratio')}
                  className="flex-1 accent-[var(--accent)]"
                />
                <span className="text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {swingPct >= 64 ? t('标准三连音', 'Shuffle') : t('轻摇摆', 'Light')}
                </span>
              </div>
            )}

            {/* 6 Studio Percussion Tones */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--text-muted)]">
                {t('6 款专业节拍音色（点选即试听）', 'STUDIO CLICK VOICE')}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {TONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTone(opt.id);
                      guitarSynth.unlock();
                      guitarSynth.playMetronomeClick('strong', opt.id, volume);
                    }}
                    className={`h-8 rounded-[9px] text-[12px] font-semibold transition ${
                      tone === opt.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'zh' ? opt.zh : opt.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Volume Slider */}
            <div className="flex items-center gap-3 pt-1">
              <Volume2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <span className="font-readout font-semibold text-[var(--text-muted)] w-16 shrink-0">
                {Math.round(volume * 100)}%
              </span>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={volume}
                aria-label={t('节拍音量', 'Volume')}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]"
              />
            </div>
          </div>
        )}

        {deckTab === 'trainer' && (
          <div className="space-y-3 text-xs">
            {/* Speed Trainer Card */}
            <div className="rounded-[14px] bg-[var(--bg-soft)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#007AFF]" />
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {t('渐进提速教练（自动阶梯加速）', 'Speed Trainer')}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {t('爬格子 / 扫弦提速神器，每 N 小节自动提速', 'Auto-bump BPM every N bars')}
                    </div>
                  </div>
                </div>
                <IosSwitch checked={trainerOn} onChange={setTrainerOn} ariaLabel="开启渐进提速" />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <label className="space-y-1">
                  <span className="text-[10.5px] text-[var(--text-muted)]">{t('目标 BPM', 'Target')}</span>
                  <input
                    type="number"
                    min={40}
                    max={240}
                    value={trainerTargetBpm}
                    onChange={(e) => setTrainerTargetBpm(Math.max(40, Math.min(240, Number(e.target.value) || 120)))}
                    className="w-full h-8 px-2.5 rounded-[8px] bg-[var(--bg-card)] border border-[var(--border-subtle)] font-readout font-bold text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px] text-[var(--text-muted)]">{t('每次提速', 'Step')}</span>
                  <select
                    value={trainerStepBpm}
                    onChange={(e) => setTrainerStepBpm(Number(e.target.value))}
                    className="w-full h-8 px-2 rounded-[8px] bg-[var(--bg-card)] border border-[var(--border-subtle)] font-readout font-bold text-[var(--text-primary)]"
                  >
                    {[2, 4, 5, 8, 10].map((v) => (
                      <option key={v} value={v}>+{v} BPM</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px] text-[var(--text-muted)]">{t('间隔小节', 'Every')}</span>
                  <select
                    value={trainerEveryBars}
                    onChange={(e) => setTrainerEveryBars(Number(e.target.value))}
                    className="w-full h-8 px-2 rounded-[8px] bg-[var(--bg-card)] border border-[var(--border-subtle)] font-readout font-bold text-[var(--text-primary)]"
                  >
                    {[2, 4, 8, 12].map((v) => (
                      <option key={v} value={v}>{t(`每 ${v} 小节`, `${v} bars`)}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Gap Click Internal-Clock Trainer */}
            <div className="rounded-[14px] bg-[var(--bg-soft)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <VolumeX className="w-4 h-4 text-[#FF9500]" />
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {t('静音防飘训练（Gap Click 练人体时钟）', 'Gap Click Internal Clock')}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {t('自动静音几小节，检验自己会不会越弹越快', 'Mutes periodically to test inner pulse')}
                    </div>
                  </div>
                </div>
                <IosSwitch checked={gapOn} onChange={setGapOn} ariaLabel="开启静音训练" />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="space-y-1">
                  <span className="text-[10.5px] text-[var(--text-muted)]">{t('正常发声小节', 'Play Bars')}</span>
                  <select
                    value={gapPlayBars}
                    onChange={(e) => setGapPlayBars(Number(e.target.value))}
                    className="w-full h-8 px-2 rounded-[8px] bg-[var(--bg-card)] border border-[var(--border-subtle)] font-readout font-bold text-[var(--text-primary)]"
                  >
                    {[1, 2, 3, 4].map((v) => (
                      <option key={v} value={v}>{t(`响 ${v} 小节`, `${v} bars on`)}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px] text-[var(--text-muted)]">{t('静音考验小节', 'Silent Bars')}</span>
                  <select
                    value={gapMuteBars}
                    onChange={(e) => setGapMuteBars(Number(e.target.value))}
                    className="w-full h-8 px-2 rounded-[8px] bg-[var(--bg-card)] border border-[var(--border-subtle)] font-readout font-bold text-[var(--text-primary)]"
                  >
                    {[1, 2].map((v) => (
                      <option key={v} value={v}>{t(`静音 ${v} 小节`, `${v} bar mute`)}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>
        )}

        {deckTab === 'presets' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <input
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder={t(`给当前配置起名（如：《晴天》${bpm} BPM）`, 'Preset name…')}
                className="flex-1 h-9 px-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={saveCurrentPreset}
                className="h-9 px-3.5 rounded-[10px] bg-[var(--accent)] text-white text-[12px] font-bold inline-flex items-center gap-1 shrink-0 active:scale-95 transition"
              >
                <Bookmark className="w-3.5 h-3.5" />
                {t('保存', 'Save')}
              </button>
            </div>

            <div className="space-y-1.5">
              {savedPresets.map((p) => (
                <div
                  key={p.id}
                  onClick={() => loadPreset(p)}
                  className="px-3 py-2.5 rounded-[12px] bg-[var(--bg-soft)] hover:bg-[var(--accent-soft)]/50 flex items-center justify-between gap-2 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-[var(--text-primary)] truncate flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="text-[11px] font-readout text-[var(--text-muted)] mt-0.5">
                      {p.bpm} BPM · {p.meter} · {TONE_OPTIONS.find((x) => x.id === p.tone)?.zh ?? p.tone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePreset(p.id);
                    }}
                    aria-label={t('删除预设', 'Delete preset')}
                    className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[#FF3B30]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
