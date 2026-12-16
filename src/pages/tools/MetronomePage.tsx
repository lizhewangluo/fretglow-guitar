import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, Minus, Plus, Hand, ChevronDown, RotateCcw } from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, type MetronomeTone } from '../../audio/guitarSynth';

const SIMPLE_PRESETS = [
  { labelZh: '慢练', labelEn: 'Slow', bpm: 60 },
  { labelZh: '民谣', labelEn: 'Folk', bpm: 80 },
  { labelZh: '流行', labelEn: 'Pop', bpm: 100 },
  { labelZh: '欢快', labelEn: 'Fast', bpm: 120 },
];

// 24 bezel calibration ticks around the outer perimeter
const BEZEL_TICKS = Array.from({ length: 24 }, (_, i) => {
  const deg = (i / 24) * 360 - 90;
  const rad = (deg * Math.PI) / 180;
  return { i, rad };
});

function isBackbeatIndex(beatIdx: number, beatsPerBar: number): boolean {
  if (beatsPerBar === 4) return beatIdx === 1 || beatIdx === 3;
  if (beatsPerBar === 2) return beatIdx === 1;
  if (beatsPerBar === 3) return beatIdx === 1 || beatIdx === 2;
  if (beatsPerBar === 6) return beatIdx === 3;
  return beatIdx === 1;
}

export const MetronomePage: React.FC = () => {
  const { lang, t, logPractice } = useApp();

  const [bpm, setBpm] = useState(80);
  const [meter, setMeter] = useState<'2/4' | '3/4' | '4/4' | '6/8'>('4/4');
  const [subdiv, setSubdiv] = useState<'1' | '2' | '3' | '4' | 'backbeat'>('1');
  const [tone, setTone] = useState<MetronomeTone>('wood');
  const [volume, setVolume] = useState(0.8);
  const [playing, setPlaying] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [beat, setBeat] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const tapTimesRef = useRef<number[]>([]);
  const loggedRef = useRef(false);
  const bpmRef = useRef(bpm);
  const toneRef = useRef(tone);
  const volumeRef = useRef(volume);
  const subdivRef = useRef(subdiv);
  const beatsPerBarRef = useRef(4);
  const subCountRef = useRef(1);
  const sweepOrbRef = useRef<SVGCircleElement | null>(null);
  const barAnchorAudioTimeRef = useRef(0);
  const barDurationSecRef = useRef(3);

  const beatsPerBar = meter === '2/4' ? 2 : meter === '3/4' ? 3 : meter === '6/8' ? 6 : 4;
  const subCount = subdiv === '2' ? 2 : subdiv === '3' ? 3 : subdiv === '4' ? 4 : 1;

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);
  useEffect(() => {
    toneRef.current = tone;
  }, [tone]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    subdivRef.current = subdiv;
    subCountRef.current = subCount;
  }, [subdiv, subCount]);
  useEffect(() => {
    beatsPerBarRef.current = beatsPerBar;
    setBeat((prev) => prev % beatsPerBar);
  }, [beatsPerBar]);

  const handleTapTempo = useCallback(() => {
    const now = performance.now();
    const list = tapTimesRef.current.filter((ts) => now - ts < 2500);
    list.push(now);
    tapTimesRef.current = list.slice(-5);
    guitarSynth.playMetronomeClick('sub', toneRef.current, 0.5);
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) sum += list[i] - list[i - 1];
      const avgMs = sum / (list.length - 1);
      const calcBpm = Math.max(40, Math.min(200, Math.round(60000 / avgMs)));
      setBpm(calcBpm);
    }
  }, []);

  // Desktop & external keyboard shortcuts (Space = Start/Stop, T = Tap, Arrows = ±1 BPM)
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
        setBpm((b) => Math.min(200, b + 1));
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setBpm((b) => Math.max(40, b - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTapTempo]);

  // True Web Audio Hardware-Clock Lookahead Scheduler (zero drift)
  useEffect(() => {
    if (!playing) {
      if (sweepOrbRef.current) {
        sweepOrbRef.current.setAttribute('cx', '104');
        sweepOrbRef.current.setAttribute('cy', '20');
      }
      return;
    }

    guitarSynth.unlock();
    const lookaheadMs = 25;
    const scheduleAheadSec = 0.11;
    let nextNoteTime = guitarSynth.getAudioTime() + 0.04;
    let curBeat = 0;
    let curSub = 0;
    const visualTimers: number[] = [];
    let cancelled = false;

    const scheduleStep = (beatIdx: number, subIdx: number, scheduledTime: number) => {
      const nowAudio = guitarSynth.getAudioTime();
      const delaySec = Math.max(0, scheduledTime - nowAudio);
      const curSubdiv = subdivRef.current;
      const curTone = toneRef.current;
      const curVol = volumeRef.current;
      const bpb = beatsPerBarRef.current;

      if (curSubdiv === 'backbeat') {
        if (isBackbeatIndex(beatIdx, bpb)) {
          guitarSynth.playMetronomeClick('strong', curTone, curVol, delaySec);
        }
      } else if (subIdx === 0) {
        guitarSynth.playMetronomeClick(
          beatIdx === 0 ? 'strong' : 'normal',
          curTone,
          curVol,
          delaySec
        );
      } else {
        guitarSynth.playMetronomeClick('sub', curTone, curVol, delaySec);
      }

      if (subIdx === 0) {
        const timerId = window.setTimeout(() => {
          if (cancelled) return;
          setBeat(beatIdx);
          if (beatIdx === 0) {
            barAnchorAudioTimeRef.current = scheduledTime;
            barDurationSecRef.current = (60 / Math.max(40, bpmRef.current)) * beatsPerBarRef.current;
          }
        }, Math.max(0, delaySec * 1000));
        visualTimers.push(timerId);
      }
    };

    barAnchorAudioTimeRef.current = nextNoteTime;
    barDurationSecRef.current = (60 / Math.max(40, bpmRef.current)) * beatsPerBarRef.current;

    const scheduler = () => {
      if (cancelled) return;
      const nowAudio = guitarSynth.getAudioTime();
      while (nextNoteTime < nowAudio + scheduleAheadSec) {
        const bpb = beatsPerBarRef.current;
        const sc = subCountRef.current;
        scheduleStep(curBeat % bpb, curSub, nextNoteTime);

        const stepSec = 60 / Math.max(40, bpmRef.current) / Math.max(1, sc);
        nextNoteTime += stepSec;
        curSub += 1;
        if (curSub >= sc) {
          curSub = 0;
          curBeat = (curBeat + 1) % bpb;
        }
      }
    };

    scheduler();
    const schedId = window.setInterval(scheduler, lookaheadMs);

    // 60fps smooth perimeter indicator riding outer bezel (never crosses center BPM numerals)
    let rafId = 0;
    const animateOrb = () => {
      if (cancelled) return;
      const nowAudio = guitarSynth.getAudioTime();
      const dur = Math.max(0.25, barDurationSecRef.current);
      const frac = (((nowAudio - barAnchorAudioTimeRef.current) % dur) + dur) % dur / dur;
      const rad = (frac * 360 - 90) * (Math.PI / 180);
      const cx = 104 + Math.cos(rad) * 84;
      const cy = 104 + Math.sin(rad) * 84;
      if (sweepOrbRef.current) {
        sweepOrbRef.current.setAttribute('cx', cx.toFixed(2));
        sweepOrbRef.current.setAttribute('cy', cy.toFixed(2));
      }
      rafId = requestAnimationFrame(animateOrb);
    };
    rafId = requestAnimationFrame(animateOrb);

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

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="space-y-4 max-w-xl landscape-expand mx-auto">
      <section
        className="surface-card rounded-[24px] p-5 sm:p-6 text-center space-y-4 relative overflow-hidden transition-shadow duration-300"
        style={
          playing
            ? {
                boxShadow:
                  '0 14px 36px -10px rgba(250, 45, 72, 0.25), 0 0 0 1px rgba(250, 45, 72, 0.22)',
              }
            : undefined
        }
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-40 rounded-full blur-3xl transition-opacity duration-500 ${
            playing ? 'bg-[#FA2D48]/18 opacity-100' : 'opacity-0'
          }`}
        />
        {/* Top Precision Telemetry Row */}
        <div className="flex items-center justify-between text-[11px] font-readout text-[var(--text-muted)]">
          <span>
            {meter} · {subdiv === 'backbeat' ? t('BACKBEAT', 'BACKBEAT') : `1/${subCount}`}
          </span>
          <div className="inline-flex items-center gap-1.5">
            <span>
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
                className="p-0.5 rounded hover:text-[var(--text-primary)] transition"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="landscape-instrument-split space-y-4">
          {/* Perimeter Bezel Clock Dial */}
          <div className="flex flex-col items-center">
            <div className="relative w-[176px] h-[176px] sm:w-[208px] sm:h-[208px] flex items-center justify-center">
            <svg viewBox="0 0 208 208" className="w-full h-full select-none">
              {/* Outer track */}
              <circle
                cx="104"
                cy="104"
                r="84"
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="2"
              />

              {/* 24 subtle precision bezel ticks */}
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

              {/* Continuous 60fps perimeter sweep marker */}
              {playing && (
                <circle
                  ref={sweepOrbRef}
                  cx="104"
                  cy="20"
                  r="4.5"
                  fill="var(--accent)"
                />
              )}

              {/* Beat Nodes along outer bezel */}
              {Array.from({ length: beatsPerBar }).map((_, b) => {
                const rad = ((b / beatsPerBar) * 360 - 90) * (Math.PI / 180);
                const x = 104 + Math.cos(rad) * 84;
                const y = 104 + Math.sin(rad) * 84;
                const active = playing && beat === b;
                const backbeatTarget = subdiv === 'backbeat' && isBackbeatIndex(b, beatsPerBar);
                const fill = active
                  ? b === 0
                    ? 'var(--accent)'
                    : 'var(--text-primary)'
                  : backbeatTarget
                    ? 'var(--color-warn)'
                    : 'var(--bg-card)';
                const stroke = active
                  ? fill
                  : backbeatTarget
                    ? 'var(--color-warn)'
                    : 'var(--border-subtle)';
                const textFill = active
                  ? b === 0
                    ? '#ffffff'
                    : 'var(--bg-page)'
                  : backbeatTarget
                    ? '#ffffff'
                    : 'var(--text-secondary)';
                return (
                  <g key={b}>
                    <circle
                      cx={x}
                      cy={y}
                      r={active ? 14 : 11}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="1.5"
                    />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fill={textFill}
                      fontSize="11"
                      fontWeight="700"
                      className="font-readout"
                    >
                      {b + 1}
                    </text>
                  </g>
                );
              })}

              {/* Clean inner protective readout ring */}
              <circle
                cx="104"
                cy="104"
                r="55"
                fill="var(--bg-card)"
                stroke="var(--border-subtle)"
                strokeWidth="1"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[36px] sm:text-[42px] leading-none font-bold font-readout tracking-tight text-[var(--text-primary)]">
                {bpm}
              </span>
              <span className="mt-1 text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]">
                BPM
              </span>
            </div>
          </div>
        </div>

          {/* Slider, Presets & Primary Transport */}
          <div className="space-y-4 text-center">
            {/* Speed Slider & Tactile Stepper */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setBpm((b) => Math.max(40, b - 2))}
                aria-label={t('减慢速度', 'Decrease BPM')}
                className="w-10 h-10 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center text-[var(--text-primary)] active:scale-90 transition"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={40}
                max={200}
                value={bpm}
                aria-label="BPM"
                onChange={(e) => setBpm(Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => setBpm((b) => Math.min(200, b + 2))}
                aria-label={t('加快速度', 'Increase BPM')}
                className="w-10 h-10 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center text-[var(--text-primary)] active:scale-90 transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* 4 Everyday Speed Presets (Clean, Zero Emoji) */}
            <div className="grid grid-cols-4 gap-1.5">
              {SIMPLE_PRESETS.map((p) => {
                const active = Math.abs(bpm - p.bpm) <= 4;
                return (
                  <button
                    key={p.bpm}
                    type="button"
                    onClick={() => setBpm(p.bpm)}
                    className={`py-2 rounded-[12px] text-[12px] font-semibold border transition ${
                      active
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div>{lang === 'zh' ? p.labelZh : p.labelEn}</div>
                    <div className="text-[11px] font-readout opacity-80 mt-0.5">{p.bpm}</div>
                  </button>
                );
              })}
            </div>

            {/* Primary Play & Tap Tempo */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-2 px-7 sm:px-8 h-11 sm:h-12 rounded-full bg-[var(--accent)] text-white text-[15px] font-semibold active:scale-95 transition"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                {playing ? t('停止', 'Stop') : t('开始节拍', 'Start')}
              </button>
              <button
                type="button"
                onClick={handleTapTempo}
                className="inline-flex items-center gap-1.5 px-5 h-11 sm:h-12 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[14px] font-semibold text-[var(--text-primary)] active:scale-95 transition"
              >
                <Hand className="w-4 h-4 text-[var(--accent)]" />
                {t('连点测速', 'Tap BPM')}
              </button>
            </div>

            <p className="hidden sm:block text-[11px] text-[var(--text-muted)] font-readout">
              {t('快捷键：空格 启停 · T 连点测速 · ↑↓ 微调 BPM', 'Shortcuts: Space Play/Stop · T Tap · ↑↓ Adjust BPM')}
            </p>
          </div>
        </div>
      </section>

      {/* Collapsible Meter / Subdivision / Tone Settings */}
      <section className="ios-group overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-[13px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-soft)]/50 transition"
        >
          <span className="font-readout">
            {t(
              `拍号 ${meter} · 音量 ${Math.round(volume * 100)}% · 计时 ${mm}:${ss}`,
              `Meter ${meter} · Vol ${Math.round(volume * 100)}% · ${mm}:${ss}`
            )}
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showMore ? 'rotate-180' : ''}`} />
        </button>

        {showMore && (
          <div className="p-4 pt-3 border-t border-[var(--ios-separator)] space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {t('拍号', 'Meter')}
                </span>
                <select
                  value={meter}
                  onChange={(e) => setMeter(e.target.value as typeof meter)}
                  className="w-full h-10 px-3 rounded-[10px] bg-[var(--bg-soft)] font-semibold text-[var(--text-primary)]"
                >
                  <option value="2/4">2/4 拍</option>
                  <option value="3/4">3/4 拍</option>
                  <option value="4/4">4/4 拍</option>
                  <option value="6/8">6/8 拍</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {t('节奏细分', 'Subdivision')}
                </span>
                <select
                  value={subdiv}
                  onChange={(e) => setSubdiv(e.target.value as typeof subdiv)}
                  className="w-full h-10 px-3 rounded-[10px] bg-[var(--bg-soft)] font-semibold text-[var(--text-primary)]"
                >
                  <option value="1">{t('每拍 1 响', 'Quarter')}</option>
                  <option value="2">{t('每拍 2 响', '8th')}</option>
                  <option value="3">{t('三连音', 'Triplet')}</option>
                  <option value="4">{t('每拍 4 响', '16th')}</option>
                  <option value="backbeat">{t('反拍强化练习', 'Backbeat Practice')}</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {t('滴答音色', 'Tone')}
                </span>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as MetronomeTone)}
                  className="w-full h-10 px-3 rounded-[10px] bg-[var(--bg-soft)] font-semibold text-[var(--text-primary)]"
                >
                  <option value="wood">{t('木块声', 'Wood')}</option>
                  <option value="beep">{t('电子音', 'Beep')}</option>
                  <option value="rim">{t('鼓边声', 'Rim')}</option>
                </select>
              </label>
            </div>

            <div className="flex items-center gap-3 font-semibold text-[var(--text-muted)]">
              <span className="font-readout w-20 shrink-0">
                {t('音量', 'Vol')} {Math.round(volume * 100)}%
              </span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={volume}
                aria-label={t('音量', 'Volume')}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]"
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
