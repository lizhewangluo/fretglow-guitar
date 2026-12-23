import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Radio,
  RotateCcw,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, midiToFreq } from '../../audio/guitarSynth';
import {
  MicPitchListener,
  hasNativeIosMic,
  openNativeIosSettings,
  type PitchReading,
} from '../../audio/pitchDetector';

interface TuningStringDef {
  num: number; // 6..1
  label: string;
  octave: number;
  midi: number;
  hintZh?: string;
}

interface TuningPreset {
  id: string;
  shortName: string;
  name: string;
  descZh: string;
  descEn: string;
  /** Ordered 6th string (thickest) -> 1st string (thinnest) */
  strings: TuningStringDef[];
}

const TUNINGS: TuningPreset[] = [
  {
    id: 'standard',
    shortName: '标准 EADGBE',
    name: '标准调弦（EADGBE）',
    descZh: '95% 民谣、古典与电吉他都用这一套，拨响空弦看琴头亮灯即可',
    descEn: 'Standard EADGBE tuning for acoustic, classical & electric',
    strings: [
      { num: 6, label: 'E', octave: 2, hintZh: '最粗', midi: 40 },
      { num: 5, label: 'A', octave: 2, midi: 45 },
      { num: 4, label: 'D', octave: 3, midi: 50 },
      { num: 3, label: 'G', octave: 3, midi: 55 },
      { num: 2, label: 'B', octave: 3, midi: 59 },
      { num: 1, label: 'E', octave: 4, hintZh: '最细', midi: 64 },
    ],
  },
  {
    id: 'drop-d',
    shortName: 'Drop D',
    name: '降 D 调弦（Drop D）',
    descZh: '只把最粗的 6 弦拧松一个全音到 D，摇滚与指弹低音更厚重',
    descEn: 'Drop 6th string to D for deeper low end',
    strings: [
      { num: 6, label: 'D', octave: 2, hintZh: '降全音', midi: 38 },
      { num: 5, label: 'A', octave: 2, midi: 45 },
      { num: 4, label: 'D', octave: 3, midi: 50 },
      { num: 3, label: 'G', octave: 3, midi: 55 },
      { num: 2, label: 'B', octave: 3, midi: 59 },
      { num: 1, label: 'E', octave: 4, midi: 64 },
    ],
  },
  {
    id: 'half-down',
    shortName: '降半音 Eb',
    name: '降半音调弦（Eb Standard）',
    descZh: '每根弦整体降半音，唱高音更轻松，摇滚/布鲁斯手感更柔软',
    descEn: 'Half-step down across all 6 strings for softer tension & vocal ease',
    strings: [
      { num: 6, label: 'Eb', octave: 2, midi: 39 },
      { num: 5, label: 'Ab', octave: 2, midi: 44 },
      { num: 4, label: 'Db', octave: 3, midi: 49 },
      { num: 3, label: 'Gb', octave: 3, midi: 54 },
      { num: 2, label: 'Bb', octave: 3, midi: 58 },
      { num: 1, label: 'Eb', octave: 4, midi: 63 },
    ],
  },
  {
    id: 'dadgad',
    shortName: 'DADGAD',
    name: '指弹特殊调弦（DADGAD）',
    descZh: '空弦一扫即是开阔清亮的凯尔特指弹氛围和声',
    descEn: 'Open Celtic Dsus4 tuning for cinematic fingerstyle',
    strings: [
      { num: 6, label: 'D', octave: 2, midi: 38 },
      { num: 5, label: 'A', octave: 2, midi: 45 },
      { num: 4, label: 'D', octave: 3, midi: 50 },
      { num: 3, label: 'G', octave: 3, midi: 55 },
      { num: 2, label: 'A', octave: 3, midi: 57 },
      { num: 1, label: 'D', octave: 4, midi: 62 },
    ],
  },
  {
    id: 'open-g',
    shortName: 'Open G',
    name: '开放 G 调弦（DGDGBD）',
    descZh: '空弦一扫即是大三和弦 G，滑棒布鲁斯与开放指弹神器',
    descEn: 'Open G major chord across all strings for slide & roots acoustic',
    strings: [
      { num: 6, label: 'D', octave: 2, midi: 38 },
      { num: 5, label: 'G', octave: 2, midi: 43 },
      { num: 4, label: 'D', octave: 3, midi: 50 },
      { num: 3, label: 'G', octave: 3, midi: 55 },
      { num: 2, label: 'B', octave: 3, midi: 59 },
      { num: 1, label: 'D', octave: 4, midi: 62 },
    ],
  },
];

/**
 * Physical 3+3 Acoustic Guitar Headstock Geometry (front view, neck at bottom):
 * Strings across the nut left -> right: 6 (idx 0), 5 (idx 1), 4 (idx 2), 3 (idx 3), 2 (idx 4), 1 (idx 5)
 * Left posts bottom -> top:  6 (bottom-left), 5 (mid-left), 4 (top-left)
 * Right posts top -> bottom: 3 (top-right), 2 (mid-right), 1 (bottom-right)
 * Zero string crossing — 100% faithful to real dreadnought / Martin / Taylor acoustic guitars.
 */
interface HeadstockStringGeo {
  strIdx: number; // 0..5 -> 6..1
  side: 'left' | 'right';
  row: 0 | 1 | 2; // 0=top, 1=mid, 2=bottom
  nutX: number;
  postX: number;
  postY: number;
  strokeWidth: number;
  baseColor: string;
}

const HEADSTOCK_STRINGS: HeadstockStringGeo[] = [
  { strIdx: 0, side: 'left', row: 2, nutX: 112, postX: 108, postY: 184, strokeWidth: 3.3, baseColor: '#D89E59' }, // 6E
  { strIdx: 1, side: 'left', row: 1, nutX: 131, postX: 108, postY: 124, strokeWidth: 2.8, baseColor: '#DFAC6B' }, // 5A
  { strIdx: 2, side: 'left', row: 0, nutX: 150, postX: 108, postY: 64, strokeWidth: 2.35, baseColor: '#E6BA7F' }, // 4D
  { strIdx: 3, side: 'right', row: 0, nutX: 170, postX: 212, postY: 64, strokeWidth: 1.95, baseColor: '#EDCE99' }, // 3G
  { strIdx: 4, side: 'right', row: 1, nutX: 189, postX: 212, postY: 124, strokeWidth: 1.45, baseColor: '#DCE3EC' }, // 2B
  { strIdx: 5, side: 'right', row: 2, nutX: 208, postX: 212, postY: 184, strokeWidth: 1.15, baseColor: '#F3F6FA' }, // 1E
];

// Peg columns flanking the headstock (top -> bottom matching physical posts)
const LEFT_PEG_INDICES = [2, 1, 0] as const; // 4D (top), 5A (mid), 6E (bottom)
const RIGHT_PEG_INDICES = [3, 4, 5] as const; // 3G (top), 2B (mid), 1E (bottom)

const METER_TICKS = Array.from({ length: 21 }, (_, i) => {
  const cents = -50 + i * 5;
  return {
    cents,
    pct: ((cents + 50) / 100) * 100,
    isZero: cents === 0,
    isMajor: cents % 25 === 0,
  };
});

export const TunerPage: React.FC = () => {
  const { lang, t } = useApp();
  const [tuningId, setTuningId] = useState('standard');
  const [a4, setA4] = useState(440);
  const [autoMode, setAutoMode] = useState(true);
  const [selectedStrIdx, setSelectedStrIdx] = useState<number>(0);
  const [listening, setListening] = useState(false);
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pluckedIdx, setPluckedIdx] = useState<number | null>(null);
  const [tunedSet, setTunedSet] = useState<Set<number>>(() => new Set());

  const micRef = useRef<MicPitchListener | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const targetPctRef = useRef(50);
  const smoothPctRef = useRef(50);
  const velocityRef = useRef(0);
  const lastValidTsRef = useRef(0);
  const inTuneSinceRef = useRef<number | null>(null);
  const pendingStrIdxRef = useRef<{ idx: number; count: number }>({ idx: 0, count: 0 });
  const pluckTimerRef = useRef<number | null>(null);

  const tuning = TUNINGS.find((x) => x.id === tuningId) ?? TUNINGS[0];
  const targetString = tuning.strings[selectedStrIdx] || tuning.strings[0];
  const targetFreq = midiToFreq(targetString.midi, a4);

  const autoModeRef = useRef(autoMode);
  const tuningRef = useRef(tuning);
  const a4Ref = useRef(a4);
  const selectedStrRef = useRef(selectedStrIdx);
  useEffect(() => { autoModeRef.current = autoMode; }, [autoMode]);
  useEffect(() => { tuningRef.current = tuning; }, [tuning]);
  useEffect(() => { selectedStrRef.current = selectedStrIdx; }, [selectedStrIdx]);
  useEffect(() => {
    a4Ref.current = a4;
    guitarSynth.setA4(a4);
    micRef.current?.setA4(a4);
  }, [a4]);

  useEffect(() => {
    setTunedSet(new Set());
    inTuneSinceRef.current = null;
  }, [tuningId]);

  useEffect(() => {
    return () => {
      micRef.current?.stop();
      if (pluckTimerRef.current !== null) window.clearTimeout(pluckTimerRef.current);
    };
  }, []);

  // Raw cent offset relative to selected target string
  const rawTargetCents = reading
    ? Math.round(1200 * Math.log2(reading.frequency / targetFreq))
    : 0;
  const clampedCents = Math.max(-50, Math.min(50, rawTargetCents));
  const isInTune = reading !== null && Math.abs(rawTargetCents) <= 5;
  const allTuned = tunedSet.size >= 6;

  useEffect(() => {
    targetPctRef.current = reading ? ((clampedCents + 50) / 100) * 100 : 50;
  }, [reading, clampedCents]);

  // Track sustained lock (±5¢ for >=420ms) to mark that peg green with a subtle crystal chime
  useEffect(() => {
    if (!listening || !isInTune) {
      inTuneSinceRef.current = null;
      return;
    }
    const now = performance.now();
    if (inTuneSinceRef.current === null) {
      inTuneSinceRef.current = now;
    }
    const checkTimer = window.setTimeout(() => {
      if (inTuneSinceRef.current !== null && performance.now() - inTuneSinceRef.current >= 400) {
        const idx = selectedStrRef.current;
        setTunedSet((prev) => {
          if (prev.has(idx)) return prev;
          guitarSynth.playInTuneChime(0.32);
          const next = new Set(prev);
          next.add(idx);
          return next;
        });
      }
    }, 430);
    return () => window.clearTimeout(checkTimer);
  }, [listening, isInTune, selectedStrIdx]);

  // 60fps spring-damped pitch slider needle + silence decay
  useEffect(() => {
    let rafId = 0;
    const step = () => {
      const now = performance.now();
      if (listening && lastValidTsRef.current > 0 && now - lastValidTsRef.current > 1150) {
        lastValidTsRef.current = 0;
        targetPctRef.current = 50;
        inTuneSinceRef.current = null;
        setReading(null);
      }

      const diff = targetPctRef.current - smoothPctRef.current;
      velocityRef.current = (velocityRef.current + diff * 0.24) * 0.68;
      smoothPctRef.current += velocityRef.current;
      if (Math.abs(diff) < 0.05 && Math.abs(velocityRef.current) < 0.05) {
        smoothPctRef.current = targetPctRef.current;
        velocityRef.current = 0;
      }

      if (indicatorRef.current) {
        indicatorRef.current.style.left = `${smoothPctRef.current.toFixed(2)}%`;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [listening]);

  const pluckReferenceString = useCallback(
    (idx: number) => {
      const s = tuning.strings[idx];
      if (!s) return;
      setSelectedStrIdx(idx);
      setPluckedIdx(idx);
      if (pluckTimerRef.current !== null) window.clearTimeout(pluckTimerRef.current);
      pluckTimerRef.current = window.setTimeout(() => setPluckedIdx(null), 700);
      guitarSynth.unlock();
      guitarSynth.playNote(s.midi, { volume: 0.74, voice: 'acoustic' });
    },
    [tuning]
  );

  const toggleListening = async () => {
    if (listening) {
      micRef.current?.stop();
      setListening(false);
      setReading(null);
      lastValidTsRef.current = 0;
      targetPctRef.current = 50;
      inTuneSinceRef.current = null;
      return;
    }
    try {
      setError(null);
      if (!micRef.current) micRef.current = new MicPitchListener();
      await micRef.current.start((r) => {
        if (r && r.clarity > 0.58) {
          lastValidTsRef.current = performance.now();
          setReading(r);
          if (autoModeRef.current) {
            const curStrings = tuningRef.current.strings;
            let bestIdx = 0;
            let bestDiff = 999;
            curStrings.forEach((s, idx) => {
              const d = Math.abs(r.midi - s.midi);
              if (d < bestDiff) {
                bestDiff = d;
                bestIdx = idx;
              }
            });
            if (pendingStrIdxRef.current.idx === bestIdx) {
              pendingStrIdxRef.current.count += 1;
              if (pendingStrIdxRef.current.count >= 2) {
                setSelectedStrIdx(bestIdx);
              }
            } else {
              pendingStrIdxRef.current = { idx: bestIdx, count: 1 };
            }
          }
        }
      }, a4Ref.current);
      setListening(true);
    } catch {
      setError(
        t(
          '未获取麦克风权限，请在系统设置中允许录音（直接点琴头两侧弦钮可听标准音）',
          'Microphone permission denied. Tap any tuning peg on the headstock for reference tone.'
        )
      );
    }
  };

  const formattedCents = reading
    ? `${rawTargetCents > 0 ? '+' : ''}${rawTargetCents}¢`
    : '0¢';

  const activeGeo = HEADSTOCK_STRINGS[selectedStrIdx] ?? HEADSTOCK_STRINGS[0];
  const pegSideTextZh =
    activeGeo.side === 'left'
      ? activeGeo.row === 0
        ? '左上'
        : activeGeo.row === 1
          ? '左中'
          : '左下'
      : activeGeo.row === 0
        ? '右上'
        : activeGeo.row === 1
          ? '右中'
          : '右下';

  const renderPegButton = (strIdx: number, side: 'left' | 'right') => {
    const s = tuning.strings[strIdx];
    const isActive = selectedStrIdx === strIdx;
    const isTuned = tunedSet.has(strIdx);
    const showCue = isActive && listening && reading !== null && !isInTune;
    const isFlat = rawTargetCents < 0;

    return (
      <div
        key={s.num}
        className={`relative flex items-center ${side === 'left' ? 'justify-end' : 'justify-start'}`}
      >
        <button
          type="button"
          onClick={() => pluckReferenceString(strIdx)}
          aria-label={t(`试听 ${s.num} 弦 ${s.label}${s.octave}`, `Pluck string ${s.num} ${s.label}${s.octave}`)}
          className={`relative w-[54px] h-[54px] sm:w-[60px] sm:h-[60px] rounded-full flex flex-col items-center justify-center transition-all active:scale-90 select-none ${
            isTuned && !isActive
              ? 'bg-[#34C759]/14 border-2 border-[#34C759] text-[#15803D] dark:text-[#4ADE80]'
              : isActive && isInTune
                ? 'bg-[#34C759] text-white border-2 border-[#34C759] scale-105 shadow-[0_8px_22px_-4px_rgba(52,199,89,0.55)]'
                : isActive
                  ? 'bg-[#FA2D48] text-white border-2 border-[#FA2D48] scale-105 shadow-[0_8px_22px_-4px_rgba(250,45,72,0.52)]'
                  : 'bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]/50'
          }`}
        >
          <span className="text-[18px] sm:text-[20px] font-black font-readout leading-none tracking-tight">
            {s.label}
          </span>
          <span
            className={`text-[10px] font-bold font-readout mt-0.5 leading-none ${
              isActive ? 'text-white/85' : 'text-[var(--text-muted)]'
            }`}
          >
            {s.num}弦
          </span>

          {/* Tuned emerald check badge */}
          {isTuned && (
            <span
              className="absolute -top-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#34C759] text-white inline-flex items-center justify-center shadow-sm border border-white dark:border-zinc-900"
              aria-label={t('已调准', 'In tune')}
            >
              <CheckCircle2 className="w-3 h-3 stroke-[2.6]" />
            </span>
          )}
        </button>

        {/* Live tightening/loosening cue tag next to active peg */}
        {showCue && (
          <span
            className={`pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded-full text-[9.5px] font-bold text-white shadow-sm ${
              isFlat ? 'bg-[#007AFF]' : 'bg-[#FF9500]'
            }`}
          >
            {isFlat ? t('拧紧 ↑', 'Tighten') : t('拧松 ↓', 'Loosen')}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3.5 max-w-xl landscape-expand mx-auto">
      {/* Main Acoustic Guitar Headstock Tuner Card */}
      <section
        className="surface-card rounded-[24px] p-4 sm:p-5 space-y-3.5 relative overflow-hidden transition-shadow duration-300"
        style={
          isInTune || allTuned
            ? {
                boxShadow:
                  '0 14px 36px -10px rgba(52, 199, 89, 0.3), 0 0 0 1px rgba(52, 199, 89, 0.35)',
              }
            : undefined
        }
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-36 rounded-full blur-3xl transition-opacity duration-500 ${
            isInTune
              ? 'bg-[#34C759]/22 opacity-100'
              : listening
                ? 'bg-[#FA2D48]/14 opacity-100'
                : 'opacity-0'
          }`}
        />

        {/* Top Bar: Mic Status + Auto/Manual + A4 Calibration */}
        <div className="relative flex items-center justify-between gap-2 text-[11px] font-semibold">
          <div className="inline-flex items-center gap-1.5 font-readout text-[var(--text-muted)]">
            <span
              className={`w-2 h-2 rounded-full ${
                isInTune
                  ? 'bg-[#34C759]'
                  : listening
                    ? 'bg-[#FA2D48] animate-pulse'
                    : 'bg-[var(--text-muted)]/35'
              }`}
            />
            <span>
              {listening ? t('听音中', 'LIVE') : t('点弦钮可听音', 'STANDBY')}
            </span>
            {tunedSet.size > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#34C759]/15 text-[#15803D] dark:text-[#4ADE80] text-[10px]">
                {tunedSet.size}/6 ✓
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoMode((v) => !v)}
              className={`h-6 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition ${
                autoMode
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
              }`}
            >
              {autoMode ? <Sparkles className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {autoMode ? t('自动认弦', 'Auto') : t('手动锁弦', 'Manual')}
            </button>
            <button
              type="button"
              onClick={() => setA4((v) => (v === 440 ? 432 : v === 432 ? 442 : 440))}
              className="h-6 px-2 rounded-full bg-[var(--bg-soft)] text-[11px] font-readout text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title={t('点击切换标准音基准频率', 'Toggle A4 reference pitch')}
            >
              A4={a4}
            </button>
          </div>
        </div>

        {/* Precision Horizontal Pitch Vernier Strip */}
        <div className="relative rounded-[18px] bg-[var(--bg-soft)]/85 border border-[var(--border-subtle)] px-3.5 py-3 space-y-2.5">
          {/* Headline Readout Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-[30px] sm:text-[34px] font-black font-readout leading-none tracking-tight ${
                  isInTune ? 'text-[#34C759]' : 'text-[var(--text-primary)]'
                }`}
              >
                {reading ? reading.noteName : targetString.label}
              </span>
              <span className="text-[14px] font-bold font-readout text-[var(--text-muted)]">
                {reading ? reading.octave : targetString.octave}
              </span>
              <span className="ml-1 px-2 py-0.5 rounded-full bg-[var(--bg-card)] text-[11px] font-semibold text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                {targetString.num}弦 · {pegSideTextZh}
              </span>
            </div>

            <div className="text-right font-readout">
              <div
                className={`text-[15px] font-black leading-tight ${
                  !reading
                    ? 'text-[var(--text-muted)]'
                    : isInTune
                      ? 'text-[#34C759]'
                      : 'text-[var(--accent)]'
                }`}
              >
                {isInTune ? t('0¢ 已调准', '0¢ IN TUNE') : formattedCents}
              </div>
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {reading ? `${reading.frequency.toFixed(1)} Hz` : `${targetFreq.toFixed(1)} Hz`}
              </div>
            </div>
          </div>

          {/* Linear Vernier Cent Gauge (-50c ... 0c ... +50c) */}
          <div className="relative h-8 flex items-center select-none" aria-label={t('音分偏差标尺', 'Cent pitch meter')}>
            {/* Base track */}
            <div className="w-full h-2 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] relative overflow-hidden">
              {/* Center emerald sweet-spot zone (±5c = 45%..55%) */}
              <div
                className={`absolute top-0 bottom-0 left-[44%] right-[44%] transition-colors ${
                  isInTune ? 'bg-[#34C759]' : 'bg-[#34C759]/25'
                }`}
              />
            </div>

            {/* 21 tick marks */}
            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-0">
              {METER_TICKS.map((tk) => (
                <span
                  key={tk.cents}
                  style={{ left: `${tk.pct}%` }}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                    tk.isZero
                      ? 'w-[2.5px] h-5 bg-[#34C759]'
                      : tk.isMajor
                        ? 'w-[1.5px] h-3.5 bg-[var(--text-muted)]/60'
                        : 'w-[1px] h-2 bg-[var(--text-muted)]/30'
                  }`}
                />
              ))}
            </div>

            {/* 60fps smooth floating pitch orb */}
            <div
              ref={indicatorRef}
              style={{ left: '50%' }}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white dark:border-zinc-900 shadow-md transition-colors duration-150 ${
                !reading
                  ? 'bg-[var(--text-muted)]/55 scale-75'
                  : isInTune
                    ? 'bg-[#34C759] scale-110 shadow-[0_0_14px_rgba(52,199,89,0.7)]'
                    : 'bg-[#FA2D48] scale-100 shadow-[0_0_12px_rgba(250,45,72,0.55)]'
              }`}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-readout text-[var(--text-muted)]">
            <span>-50¢ {t('偏低 ♭', 'Flat')}</span>
            <span className="font-bold text-[#34C759]">0¢</span>
            <span>{t('偏高 ♯', 'Sharp')} +50¢</span>
          </div>

          <div className="text-center text-[11.5px] font-semibold text-[var(--text-secondary)] pt-0.5">
            {!listening ? (
              <span className="inline-flex items-center justify-center gap-1">
                <Radio className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                {t('点下方开始调音，或直接点琴头弦钮试听', 'Tap Start below or pluck any peg')}
              </span>
            ) : !reading ? (
              <span>{t('正在听声，请拨响一根空弦…', 'Listening… pluck an open string…')}</span>
            ) : isInTune ? (
              <span className="text-[#34C759] font-bold">
                {t('音高精准！保持半秒自动打勾 ✓', 'Locked in tune ✓')}
              </span>
            ) : rawTargetCents < 0 ? (
              <span className="text-[#007AFF] font-bold inline-flex items-center justify-center gap-0.5">
                <ArrowUp className="w-3.5 h-3.5" />
                {t(`音偏低 · 拧紧 ${targetString.num} 弦（${pegSideTextZh}）`, `Flat · Tighten string ${targetString.num}`)}
              </span>
            ) : (
              <span className="text-[#FF9500] font-bold inline-flex items-center justify-center gap-0.5">
                <ArrowDown className="w-3.5 h-3.5" />
                {t(`音偏高 · 拧松 ${targetString.num} 弦（${pegSideTextZh}）`, `Sharp · Loosen string ${targetString.num}`)}
              </span>
            )}
          </div>
        </div>

        {/* ============================================================
            HERO WOODEN ACOUSTIC GUITAR HEADSTOCK (3+3 Authentic Layout)
           ============================================================ */}
        <div className="relative flex items-center justify-center py-0.5">
          <div className="w-full max-w-[364px] grid grid-cols-[62px_1fr_62px] sm:grid-cols-[70px_1fr_70px] items-stretch gap-1 sm:gap-2">
            {/* Left 3 Interactive Peg Badges: anchored to exact SVG post Y-percentages (20.14%, 41.73%, 63.31%) */}
            <div className="relative">
              {LEFT_PEG_INDICES.map((strIdx, rIdx) => {
                const topPct = rIdx === 0 ? '20.14%' : rIdx === 1 ? '41.73%' : '63.31%';
                return (
                  <div
                    key={strIdx}
                    style={{ top: topPct }}
                    className="absolute inset-x-0 -translate-y-1/2 flex justify-end"
                  >
                    {renderPegButton(strIdx, 'left')}
                  </div>
                );
              })}
            </div>

            {/* Center Handcrafted Wooden Acoustic Guitar Headstock SVG */}
            <div className="relative flex justify-center">
              <svg
                viewBox="48 8 224 278"
                className="w-full max-w-[216px] sm:max-w-[232px] h-auto select-none drop-shadow-[0_14px_24px_rgba(38,20,10,0.34)]"
                role="img"
                aria-label={t('木吉他 3+3 琴头交互调音器', 'Acoustic guitar 3+3 wooden headstock tuner')}
              >
                <defs>
                  {/* Warm Rosewood / Mahogany Headstock Wood Veneer */}
                  <linearGradient id="fgWoodHead" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#6D3D24" />
                    <stop offset="32%" stopColor="#4F2A17" />
                    <stop offset="72%" stopColor="#3B1E10" />
                    <stop offset="100%" stopColor="#261209" />
                  </linearGradient>

                  {/* Satin wood gloss reflection along left bevel */}
                  <linearGradient id="fgWoodGloss" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="rgba(255,228,196,0.20)" />
                    <stop offset="28%" stopColor="rgba(255,228,196,0.03)" />
                    <stop offset="75%" stopColor="rgba(0,0,0,0)" />
                    <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
                  </linearGradient>

                  {/* Darker Ebony / Rosewood Fretboard Neck */}
                  <linearGradient id="fgFretboard" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#2A170E" />
                    <stop offset="50%" stopColor="#3C2115" />
                    <stop offset="100%" stopColor="#24130B" />
                  </linearGradient>

                  {/* Brushed Champagne Chrome Tuning Hardware */}
                  <linearGradient id="fgChromePeg" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#F8FAFC" />
                    <stop offset="45%" stopColor="#CBD5E1" />
                    <stop offset="100%" stopColor="#64748B" />
                  </linearGradient>

                  {/* Warm Bone / Ivory Guitar Nut */}
                  <linearGradient id="fgBoneNut" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#FFFDF5" />
                    <stop offset="55%" stopColor="#F3E8D2" />
                    <stop offset="100%" stopColor="#D6C4A5" />
                  </linearGradient>

                  {/* Gold Mother-of-Pearl Inlay */}
                  <linearGradient id="fgPearlGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FEF3C7" />
                    <stop offset="50%" stopColor="#FBBF24" />
                    <stop offset="100%" stopColor="#D97706" />
                  </linearGradient>
                </defs>

                {/* Metallic Tuning Machine Stems & Kidney-Bean Peg Buttons (3 Left + 3 Right) */}
                {HEADSTOCK_STRINGS.map((geo) => {
                  const isActive = selectedStrIdx === geo.strIdx;
                  const isTuned = tunedSet.has(geo.strIdx);
                  const isLeft = geo.side === 'left';
                  const stemX = isLeft ? 64 : 230;
                  const knobCx = isLeft ? 62 : 258;
                  return (
                    <g
                      key={`hw-${geo.strIdx}`}
                      onClick={() => pluckReferenceString(geo.strIdx)}
                      className="cursor-pointer"
                    >
                      {/* Horizontal shaft connecting peg button to wooden headstock */}
                      <rect
                        x={stemX}
                        y={geo.postY - 4}
                        width={26}
                        height={8}
                        rx={3}
                        fill="url(#fgChromePeg)"
                        stroke="#475569"
                        strokeWidth="0.7"
                      />
                      {/* Flared acoustic kidney-bean peg button */}
                      <rect
                        x={knobCx - 10}
                        y={geo.postY - 12}
                        width={20}
                        height={24}
                        rx={7}
                        fill={
                          isActive
                            ? isInTune
                              ? '#34C759'
                              : '#FA2D48'
                            : isTuned
                              ? '#4ADE80'
                              : 'url(#fgChromePeg)'
                        }
                        stroke={isActive ? '#FFFFFF' : '#475569'}
                        strokeWidth={isActive ? 1.5 : 0.9}
                      />
                      {/* Specular highlight ridge on peg button */}
                      <line
                        x1={knobCx - 4}
                        y1={geo.postY - 7}
                        x2={knobCx - 4}
                        y2={geo.postY + 7}
                        stroke="rgba(255,255,255,0.55)"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}

                {/* Neck & Rosewood Fretboard Base below the Nut */}
                <path
                  d="M 101 232 L 219 232 L 226 286 L 94 286 Z"
                  fill="url(#fgFretboard)"
                  stroke="#E8D7BC"
                  strokeWidth="1.4"
                />
                {/* First Silver Fret Wire */}
                <line x1="97" y1="274" x2="223" y2="274" stroke="#E2E8F0" strokeWidth="2.4" />
                <line x1="97" y1="275.5" x2="223" y2="275.5" stroke="#64748B" strokeWidth="0.8" />

                {/* Classic Dreadnought / Taylor Curved Wooden Headstock Body */}
                <path
                  d="M 88 26
                     Q 124 14, 160 22
                     Q 196 14, 232 26
                     L 237 194
                     Q 237 215, 219 232
                     L 101 232
                     Q 83 215, 83 194
                     Z"
                  fill="url(#fgWoodHead)"
                  stroke="#E5C9A1"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />

                {/* Inner Purfling Pin-Stripe Binding */}
                <path
                  d="M 93 31
                     Q 125 21, 160 28
                     Q 195 21, 227 31
                     L 231 192
                     Q 231 210, 215 227
                     L 105 227
                     Q 89 210, 89 192
                     Z"
                  fill="none"
                  stroke="rgba(255,235,205,0.28)"
                  strokeWidth="0.9"
                />

                {/* Subtle Vertical Rosewood Grain Streaks */}
                <g opacity="0.16" stroke="#1A0B05" strokeLinecap="round" fill="none">
                  <path d="M 116 32 Q 112 120, 118 225" strokeWidth="2.2" />
                  <path d="M 138 28 Q 144 125, 136 226" strokeWidth="1.6" />
                  <path d="M 160 29 Q 157 125, 162 225" strokeWidth="2.0" />
                  <path d="M 183 28 Q 178 122, 185 226" strokeWidth="1.5" />
                  <path d="M 206 32 Q 210 120, 204 225" strokeWidth="2.1" />
                </g>

                {/* Glossy Wood Sheen Overlay */}
                <path
                  d="M 88 26 Q 124 14, 160 22 Q 196 14, 232 26 L 237 194 Q 237 215, 219 232 L 101 232 Q 83 215, 83 194 Z"
                  fill="url(#fgWoodGloss)"
                  pointerEvents="none"
                />

                {/* Headstock Mother-of-Pearl Brand Inlay */}
                <text
                  x="160"
                  y="46"
                  textAnchor="middle"
                  fill="url(#fgPearlGold)"
                  fontSize="12.5"
                  fontWeight="800"
                  letterSpacing="1.6"
                  style={{ fontStyle: 'italic' }}
                >
                  FretGlow
                </text>
                <polygon points="160,52 164,56 160,60 156,56" fill="url(#fgPearlGold)" opacity="0.85" />

                {/* Classic Bell Truss-Rod Cover above the Nut */}
                <path
                  d="M 151 226 L 154 202 Q 160 194, 166 202 L 169 226 Z"
                  fill="#18120F"
                  stroke="#94745C"
                  strokeWidth="0.9"
                />
                <circle cx="160" cy="203" r="1.4" fill="#CBD5E1" />
                <circle cx="155" cy="221" r="1.3" fill="#CBD5E1" />
                <circle cx="165" cy="221" r="1.3" fill="#CBD5E1" />

                {/* Ivory / Bone Nut (琴枕) */}
                <rect
                  x="100"
                  y="229"
                  width="120"
                  height="11"
                  rx="2.5"
                  fill="url(#fgBoneNut)"
                  stroke="#A69072"
                  strokeWidth="1"
                />

                {/* 6 Metallic Winding Posts + Active Glow Halos */}
                {HEADSTOCK_STRINGS.map((geo) => {
                  const isActive = selectedStrIdx === geo.strIdx;
                  const isTuned = tunedSet.has(geo.strIdx);
                  const ringColor = isActive
                    ? isInTune
                      ? '#34C759'
                      : '#FA2D48'
                    : isTuned
                      ? '#34C759'
                      : '#CBD5E1';
                  return (
                    <g
                      key={`post-${geo.strIdx}`}
                      onClick={() => pluckReferenceString(geo.strIdx)}
                      className="cursor-pointer"
                    >
                      {isActive && (
                        <circle
                          cx={geo.postX}
                          cy={geo.postY}
                          r={16}
                          fill={isInTune ? 'rgba(52,199,89,0.28)' : 'rgba(250,45,72,0.28)'}
                        />
                      )}
                      {/* Chrome Hex Bushing */}
                      <circle
                        cx={geo.postX}
                        cy={geo.postY}
                        r={10.5}
                        fill="url(#fgChromePeg)"
                        stroke={ringColor}
                        strokeWidth={isActive || isTuned ? 2.1 : 1}
                      />
                      {/* Inner Tuning Post Cap */}
                      <circle
                        cx={geo.postX}
                        cy={geo.postY}
                        r={5.2}
                        fill="#334155"
                        stroke="#F8FAFC"
                        strokeWidth="1.2"
                      />
                      <circle cx={geo.postX} cy={geo.postY} r={1.8} fill="#E2E8F0" />
                    </g>
                  );
                })}

                {/* 6 Acoustic Guitar Strings (Nut -> Posts & Down Neck) with Plucked Vibration Glow */}
                {HEADSTOCK_STRINGS.map((geo) => {
                  const isActive = selectedStrIdx === geo.strIdx;
                  const isVibrating = pluckedIdx === geo.strIdx || (isActive && listening && reading !== null);
                  const isTuned = tunedSet.has(geo.strIdx);
                  const activeStroke = isActive
                    ? isInTune
                      ? '#4ADE80'
                      : '#FF5E7E'
                    : isTuned
                      ? '#86EFAC'
                      : geo.baseColor;
                  const pathD = `M ${geo.nutX} 286 L ${geo.nutX} 234 L ${geo.postX} ${geo.postY}`;

                  return (
                    <g
                      key={`str-${geo.strIdx}`}
                      onClick={() => pluckReferenceString(geo.strIdx)}
                      className="cursor-pointer"
                    >
                      {/* Invisible wide touch hit area for easy finger plucking */}
                      <path d={pathD} fill="none" stroke="transparent" strokeWidth="13" />
                      {/* Vibration aura when active or plucked */}
                      {(isActive || isVibrating) && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke={isInTune ? '#34C759' : '#FA2D48'}
                          strokeWidth={geo.strokeWidth + 4.5}
                          strokeLinecap="round"
                          opacity={isVibrating ? 0.42 : 0.24}
                          className={isVibrating ? 'animate-pulse' : undefined}
                        />
                      )}
                      {/* Actual metallic string */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={activeStroke}
                        strokeWidth={geo.strokeWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* Nut slot indicator dot */}
                      <circle cx={geo.nutX} cy={234.5} r={1.3} fill="#786348" />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Right 3 Interactive Peg Badges: anchored to exact SVG post Y-percentages */}
            <div className="relative">
              {RIGHT_PEG_INDICES.map((strIdx, rIdx) => {
                const topPct = rIdx === 0 ? '20.14%' : rIdx === 1 ? '41.73%' : '63.31%';
                return (
                  <div
                    key={strIdx}
                    style={{ top: topPct }}
                    className="absolute inset-x-0 -translate-y-1/2 flex justify-start"
                  >
                    {renderPegButton(strIdx, 'right')}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* All-Tuned Celebration Pill */}
        {allTuned && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-[14px] bg-[#34C759]/14 border border-[#34C759]/35 text-[12.5px] font-bold text-[#15803D] dark:text-[#4ADE80]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {t('6 根弦全部调准！现在去弹曲谱吧', 'All 6 strings in tune! Ready to play')}
            </span>
            <button
              type="button"
              onClick={() => setTunedSet(new Set())}
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#34C759]/20"
            >
              <RotateCcw className="w-3 h-3" />
              {t('重测', 'Reset')}
            </button>
          </div>
        )}

        {/* Primary Action Row: Start/Stop Mic + Reference Strum */}
        <div className="flex items-center justify-center gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => void toggleListening()}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-7 h-11 rounded-full font-bold text-[14.5px] transition active:scale-95 shadow-sm ${
              listening
                ? 'bg-[var(--text-primary)] text-[var(--bg-page)]'
                : 'text-white'
            }`}
            style={
              !listening
                ? {
                    background: 'linear-gradient(135deg, #FA2D48 0%, #FF5E3A 100%)',
                    boxShadow: '0 8px 20px -6px rgba(250, 45, 72, 0.5)',
                  }
                : undefined
            }
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {listening ? t('停止调音', 'Stop Mic') : t('开始麦克风调音', 'Start Mic Tuner')}
          </button>

          <button
            type="button"
            onClick={() => pluckReferenceString(selectedStrIdx)}
            className="h-11 px-4 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 active:scale-95 transition shrink-0"
          >
            <Volume2 className="w-4 h-4 text-[var(--accent)]" />
            <span>{t(`听 ${targetString.num} 弦`, `Hear ${targetString.label}`)}</span>
          </button>
        </div>

        {error && (
          <div className="text-center space-y-2">
            <p className="text-[12px] text-[var(--accent)] font-medium">{error}</p>
            {hasNativeIosMic() && (
              <button
                type="button"
                onClick={() => openNativeIosSettings()}
                className="inline-flex items-center gap-1.5 h-8 px-4 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold active:scale-95 transition"
              >
                {t('前往 iOS 系统设置开启麦克风', 'Open iOS Settings for Mic')}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Quick Alternate Tuning Presets Strip (Always Visible, 1-Tap Switch) */}
      <section className="ios-group p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-muted)]">
          <span>{t('常用调弦预设（点击切换琴头音高）', 'TUNING PRESETS')}</span>
          {tunedSet.size > 0 && (
            <button
              type="button"
              onClick={() => setTunedSet(new Set())}
              className="text-[var(--accent)] inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              {t('清除勾选', 'Clear')}
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {TUNINGS.map((p) => {
            const active = tuningId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setTuningId(p.id)}
                className={`shrink-0 h-8 px-3 rounded-full text-[12px] font-semibold transition ${
                  active
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
          {lang === 'zh' ? tuning.descZh : tuning.descEn}
        </p>
      </section>
    </div>
  );
};
